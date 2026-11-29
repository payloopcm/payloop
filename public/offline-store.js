// offline-store.js — Étape 2 du mode hors-ligne.
// Garde une copie locale (sur l'appareil, via IndexedDB) des factures, clients,
// produits et paiements déjà chargés, pour pouvoir les CONSULTER sans connexion.
// Étape 3 : on peut maintenant aussi CRÉER une facture ou CHANGER son statut hors
// connexion — ces actions sont mises dans une file d'attente locale, et envoyées
// automatiquement au serveur dès que la connexion revient.

const OFFLINE_DB_NAME = 'payloop-offline';
const OFFLINE_DB_VERSION = 2;
const OFFLINE_STORE_NAME = 'snapshot';
const OFFLINE_QUEUE_STORE_NAME = 'queue';

function openOfflineDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(OFFLINE_DB_NAME, OFFLINE_DB_VERSION);
        request.onupgradeneeded = () => {
            if (!request.result.objectStoreNames.contains(OFFLINE_STORE_NAME)) {
                request.result.createObjectStore(OFFLINE_STORE_NAME);
            }
            if (!request.result.objectStoreNames.contains(OFFLINE_QUEUE_STORE_NAME)) {
                request.result.createObjectStore(OFFLINE_QUEUE_STORE_NAME, { keyPath: 'queueId', autoIncrement: true });
            }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

// Enregistre une copie des données actuelles. Appelée après chaque chargement réussi.
async function saveOfflineSnapshot(data) {
    try {
        const db = await openOfflineDB();
        await new Promise((resolve, reject) => {
            const tx = db.transaction(OFFLINE_STORE_NAME, 'readwrite');
            tx.objectStore(OFFLINE_STORE_NAME).put({
                clients: data.clients,
                products: data.products,
                invoices: data.invoices,
                payments: data.payments,
                migrationHistory: data.migrationHistory,
                savedAt: new Date().toISOString()
            }, 'latest');
            tx.oncomplete = resolve;
            tx.onerror = () => reject(tx.error);
        });
    } catch (err) {
        console.error("Impossible d'enregistrer la copie hors-ligne :", err);
    }
}

// Relit la dernière copie enregistrée. Retourne null s'il n'y en a aucune (ou en cas d'erreur).
async function loadOfflineSnapshot() {
    try {
        const db = await openOfflineDB();
        return await new Promise((resolve, reject) => {
            const tx = db.transaction(OFFLINE_STORE_NAME, 'readonly');
            const req = tx.objectStore(OFFLINE_STORE_NAME).get('latest');
            req.onsuccess = () => resolve(req.result || null);
            req.onerror = () => reject(req.error);
        });
    } catch (err) {
        console.error('Impossible de lire la copie hors-ligne :', err);
        return null;
    }
}

// ---------------------------------------------------------------------------
// SÉRIE DE NUMÉROTATION DE L'APPAREIL
// ---------------------------------------------------------------------------
// Hors connexion, impossible de demander au serveur le numéro suivant. Chaque
// appareil reçoit donc sa propre série (A, B, C…) et tire ses numéros dedans :
// le client repart du comptoir avec un numéro définitif, et deux postes ne
// peuvent pas se télescoper puisqu'ils ne puisent pas dans la même suite.

const CLE_JETON_APPAREIL = 'payloop-jeton-appareil';
const CLE_APPAREIL = 'payloop-appareil';

// Identifiant local tiré une fois pour toutes. Sans lui, chaque rechargement
// de page demanderait une nouvelle série et la numérotation partirait en
// éventail.
function jetonAppareil() {
    try {
        let jeton = localStorage.getItem(CLE_JETON_APPAREIL);
        if (!jeton) {
            jeton = (crypto.randomUUID
                ? crypto.randomUUID()
                : Date.now().toString(36) + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2)
            ).replace(/-/g, '');
            localStorage.setItem(CLE_JETON_APPAREIL, jeton);
        }
        return jeton;
    } catch (err) {
        // Navigation privée ou stockage bloqué : pas de série, donc pas de
        // numérotation hors connexion. L'application reste utilisable.
        return null;
    }
}

function litAppareil() {
    try { return JSON.parse(localStorage.getItem(CLE_APPAREIL) || 'null'); }
    catch (err) { return null; }
}

function ecritAppareil(appareil) {
    try { localStorage.setItem(CLE_APPAREIL, JSON.stringify(appareil)); }
    catch (err) { console.error("Impossible d'enregistrer la série de l'appareil :", err); }
}

/**
 * Aligne le compteur local sur ce que le serveur a vu.
 *
 * On prend toujours le plus avancé des deux. Si les données du navigateur ont
 * été effacées, le compteur local serait reparti de zéro et aurait réattribué
 * des numéros déjà remis à des clients ; et si des factures ont été créées
 * depuis un autre poste de la même série, le serveur est en avance.
 */
function aligneCompteurAppareil(serie, annee, dernierNumero) {
    const actuel = litAppareil();
    const base = actuel && actuel.code === serie && actuel.annee === annee ? actuel : { code: serie, annee, dernier_numero: 0 };
    base.dernier_numero = Math.max(Number(base.dernier_numero || 0), Number(dernierNumero || 0));
    base.code = serie;
    base.annee = annee;
    ecritAppareil(base);
    return base;
}

/**
 * Attribue le numéro suivant de la série, localement.
 * Renvoie null si l'appareil n'a pas encore de série — il faut une première
 * connexion pour en obtenir une.
 */
function prochainNumeroLocal() {
    const appareil = litAppareil();
    if (!appareil || !appareil.code) return null;

    const annee = new Date().getFullYear();
    // Changement d'année : la suite repart à 1, comme côté serveur.
    if (appareil.annee !== annee) {
        appareil.annee = annee;
        appareil.dernier_numero = 0;
    }

    appareil.dernier_numero = Number(appareil.dernier_numero || 0) + 1;
    ecritAppareil(appareil);

    return {
        numero: 'INV-' + annee + '-' + appareil.code + String(appareil.dernier_numero).padStart(4, '0'),
        serie: appareil.code,
        sequence: appareil.dernier_numero
    };
}

/** Série de l'appareil, ou null s'il n'en a pas encore. */
function serieAppareil() {
    const a = litAppareil();
    return a && a.code ? a.code : null;
}

// Étape 3 : distingue une vraie erreur réseau (serveur injoignable, donc on peut
// travailler hors-ligne) d'une erreur renvoyée par le serveur lui-même (auquel cas
// il a bien reçu la requête, et il faut afficher son message d'erreur normalement).
function isOfflineError(error) {
    return error instanceof TypeError;
}

// Ajoute une action (création de facture ou changement de statut) à la file d'attente,
// pour l'envoyer au serveur dès que la connexion reviendra.
async function queueOfflineAction(action) {
    try {
        const db = await openOfflineDB();
        await new Promise((resolve, reject) => {
            const tx = db.transaction(OFFLINE_QUEUE_STORE_NAME, 'readwrite');
            tx.objectStore(OFFLINE_QUEUE_STORE_NAME).add({ action, createdAt: new Date().toISOString() });
            tx.oncomplete = resolve;
            tx.onerror = () => reject(tx.error);
        });
    } catch (err) {
        console.error("Impossible de mettre l'action en attente :", err);
    }
}

// Retourne la liste des actions en attente, dans l'ordre où elles ont été créées.
async function getOfflineQueue() {
    try {
        const db = await openOfflineDB();
        return await new Promise((resolve, reject) => {
            const tx = db.transaction(OFFLINE_QUEUE_STORE_NAME, 'readonly');
            const req = tx.objectStore(OFFLINE_QUEUE_STORE_NAME).getAll();
            req.onsuccess = () => resolve(req.result || []);
            req.onerror = () => reject(req.error);
        });
    } catch (err) {
        console.error('Impossible de lire la file des actions en attente :', err);
        return [];
    }
}

// Retire une action de la file une fois qu'elle a bien été envoyée au serveur.
async function removeOfflineQueueItem(queueId) {
    try {
        const db = await openOfflineDB();
        await new Promise((resolve, reject) => {
            const tx = db.transaction(OFFLINE_QUEUE_STORE_NAME, 'readwrite');
            tx.objectStore(OFFLINE_QUEUE_STORE_NAME).delete(queueId);
            tx.oncomplete = resolve;
            tx.onerror = () => reject(tx.error);
        });
    } catch (err) {
        console.error("Impossible de retirer l'action de la file :", err);
    }
}

// Nombre d'actions en attente d'envoi — utilisé pour l'indicateur de connexion.
async function getOfflineQueueCount() {
    try {
        const db = await openOfflineDB();
        return await new Promise((resolve, reject) => {
            const tx = db.transaction(OFFLINE_QUEUE_STORE_NAME, 'readonly');
            const req = tx.objectStore(OFFLINE_QUEUE_STORE_NAME).count();
            req.onsuccess = () => resolve(req.result || 0);
            req.onerror = () => reject(req.error);
        });
    } catch (err) {
        console.error('Impossible de compter les actions en attente :', err);
        return 0;
    }
}

// Marque une action comme ayant échoué, au lieu de la retirer.
//
// Une action retirée de la file sans avoir été envoyée, c'est une saisie faite
// pendant une coupure qui disparaît sans que personne ne le sache. On garde
// donc la ligne, avec la raison et le nombre de tentatives : l'utilisateur la
// voit dans le panneau de synchronisation, et c'est lui qui décide de la
// réessayer ou de l'abandonner.
async function markOfflineQueueItemFailed(queueId, erreur) {
    try {
        const db = await openOfflineDB();
        await new Promise((resolve, reject) => {
            const tx = db.transaction(OFFLINE_QUEUE_STORE_NAME, 'readwrite');
            const store = tx.objectStore(OFFLINE_QUEUE_STORE_NAME);
            const req = store.get(queueId);
            req.onsuccess = () => {
                const item = req.result;
                if (!item) return; // déjà retirée entre-temps
                item.tentatives = (item.tentatives || 0) + 1;
                item.erreur = {
                    message: (erreur && erreur.message) || 'Erreur inconnue',
                    statut: (erreur && erreur.statut) || null,
                    le: new Date().toISOString()
                };
                store.put(item);
            };
            tx.oncomplete = resolve;
            tx.onerror = () => reject(tx.error);
        });
    } catch (err) {
        console.error("Impossible de marquer l'action en échec :", err);
    }
}

// Compte les tentatives d'envoi d'une action, et renvoie le total.
//
// Sert à distinguer deux situations que l'utilisateur vit différemment : le
// réseau absent, normal ici, qu'on réessaie indéfiniment sans rien signaler ;
// et le serveur qui répond mal à chaque fois, où il faut finir par prévenir
// plutôt que de boucler en silence.
async function bumpOfflineQueueAttempts(queueId) {
    try {
        const db = await openOfflineDB();
        return await new Promise((resolve, reject) => {
            let total = 0;
            const tx = db.transaction(OFFLINE_QUEUE_STORE_NAME, 'readwrite');
            const store = tx.objectStore(OFFLINE_QUEUE_STORE_NAME);
            const req = store.get(queueId);
            req.onsuccess = () => {
                const item = req.result;
                if (!item) return;
                item.tentatives = (item.tentatives || 0) + 1;
                total = item.tentatives;
                store.put(item);
            };
            tx.oncomplete = () => resolve(total);
            tx.onerror = () => reject(tx.error);
        });
    } catch (err) {
        console.error("Impossible de compter les tentatives :", err);
        return 0;
    }
}

// Remet une action en échec dans le circuit normal (bouton « Réessayer »).
async function clearOfflineQueueItemError(queueId) {
    try {
        const db = await openOfflineDB();
        await new Promise((resolve, reject) => {
            const tx = db.transaction(OFFLINE_QUEUE_STORE_NAME, 'readwrite');
            const store = tx.objectStore(OFFLINE_QUEUE_STORE_NAME);
            const req = store.get(queueId);
            req.onsuccess = () => {
                const item = req.result;
                if (!item) return;
                delete item.erreur;
                store.put(item);
            };
            tx.oncomplete = resolve;
            tx.onerror = () => reject(tx.error);
        });
    } catch (err) {
        console.error("Impossible de réarmer l'action :", err);
    }
}

// Quand une facture créée hors-ligne reçoit enfin son identifiant serveur, les
// actions encore en file qui la désignaient par son identifiant temporaire
// doivent suivre. Sans cela, un encaissement saisi pendant la coupure partirait
// vers une facture inexistante et serait rejeté — alors que l'argent, lui, est
// bien rentré.
async function remapQueuedInvoiceId(tempId, realId) {
    try {
        const db = await openOfflineDB();
        const queue = await getOfflineQueue();
        const aCorriger = queue.filter(
            (i) => i.action && (i.action.invoiceId === tempId || i.action.invoiceRef === tempId)
        );
        if (aCorriger.length === 0) return;

        await new Promise((resolve, reject) => {
            const tx = db.transaction(OFFLINE_QUEUE_STORE_NAME, 'readwrite');
            const store = tx.objectStore(OFFLINE_QUEUE_STORE_NAME);
            for (const item of aCorriger) {
                if (item.action.invoiceId === tempId) item.action.invoiceId = realId;
                if (item.action.invoiceRef === tempId) {
                    item.action.invoiceRef = realId;
                    if (item.action.payload) item.action.payload.invoice_id = realId;
                }
                store.put(item);
            }
            tx.oncomplete = resolve;
            tx.onerror = () => reject(tx.error);
        });
    } catch (err) {
        console.error("Impossible de réaffecter les actions à la facture envoyée :", err);
    }
}

// Répartition de la file : ce qui attend simplement le réseau, et ce qui a été
// refusé par le serveur. Les deux ne se présentent pas de la même façon à
// l'utilisateur — le premier se résout tout seul, le second non.
async function getOfflineQueueStats() {
    const queue = await getOfflineQueue();
    return {
        total: queue.length,
        enAttente: queue.filter((i) => !i.erreur).length,
        enEchec: queue.filter((i) => i.erreur).length
    };
}

// Retire toute action encore en attente qui concerne une facture créée hors-ligne
// (utilisé quand l'utilisateur supprime une facture avant qu'elle ait été envoyée au serveur).
async function removeQueuedActionsForTempId(tempId) {
    try {
        const queue = await getOfflineQueue();
        for (const item of queue) {
            if (item.action.tempId === tempId || item.action.invoiceId === tempId) {
                await removeOfflineQueueItem(item.queueId);
            }
        }
    } catch (err) {
        console.error("Impossible de nettoyer la file pour la facture supprimée :", err);
    }
}
