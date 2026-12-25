function openVoiceDb() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) { reject(new Error('Browser storage unavailable')); return }
    const request = indexedDB.open('ninaivu-plus-voice', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('recordings')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error('Recording storage blocked'))
  })
}

async function accessVoice(mode, operation) {
  const db = await openVoiceDb()
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction('recordings', mode)
      const request = operation(transaction.objectStore('recordings'))
      transaction.oncomplete = () => resolve(request.result)
      transaction.onerror = () => reject(transaction.error || request.error)
      transaction.onabort = () => reject(transaction.error || new Error('Recording storage interrupted'))
    })
  } finally { db.close() }
}

export const readVoice = () => accessVoice('readonly', store => store.get('alarm'))
export const writeVoice = blob => accessVoice('readwrite', store => store.put(blob, 'alarm'))
export const deleteVoice = () => accessVoice('readwrite', store => store.delete('alarm'))
