// Run this in the browser console (F12) when the app is open
// This will delete all current sessions

async function deleteAllSessions() {
  try {
    // Get all sessions
    const response = await window.electronAPI.sessions.list({});
    if (!response.success) {
      console.error('Failed to list sessions:', response.error);
      return;
    }
    
    const sessions = response.data || [];
    console.log(`Found ${sessions.length} sessions to delete`);
    
    if (sessions.length === 0) {
      console.log('No sessions to delete');
      return;
    }
    
    // Delete each session
    let deleted = 0;
    let failed = 0;
    
    for (const session of sessions) {
      // Try different ID fields
      const sessionId = session.sessionId || session.id || session._id;
      
      if (!sessionId) {
        console.warn('Session has no valid ID:', session);
        failed++;
        continue;
      }
      
      console.log(`Deleting session: ${sessionId}`);
      const deleteResponse = await window.electronAPI.sessions.delete(sessionId);
      
      if (deleteResponse.success) {
        deleted++;
        console.log(`✓ Deleted: ${sessionId}`);
      } else {
        failed++;
        console.error(`✗ Failed to delete ${sessionId}:`, deleteResponse.error);
      }
    }
    
    console.log(`\nDone! Deleted: ${deleted}, Failed: ${failed}`);
    console.log('Refresh the page to see the changes');
    
  } catch (error) {
    console.error('Error deleting sessions:', error);
  }
}

// Run it
deleteAllSessions();
