const API_BASE = '/api'

export const api = {
  getDaily: async (date) => {
    const url = date ? `${API_BASE}/daily?date=${date}` : `${API_BASE}/daily`
    const response = await fetch(url)
    if (response.status === 404) {
      // The server's reason, for example "This puzzle is not out yet".
      const body = await response.json().catch(() => ({}))
      throw new Error(body.error ?? 'Failed to fetch daily game')
    }
    if (!response.ok) throw new Error('Failed to fetch daily game')
    return response.json()
  },

  // guess is a run id. A 409 (several runs share a name) comes back as
  // { success: false, choices } instead of an error.
  checkGuess: async (guess, date) => {
    const response = await fetch(`${API_BASE}/daily/check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guess, date })
    })
    if (!response.ok && response.status !== 409) {
      throw new Error('Failed to check guess')
    }
    return response.json()
  },

  // guesses: run ids. The server gives the day's run only when they make a
  // lost round; otherwise { success: false }.
  getRound1Answer: async (date, guesses) => {
    const response = await fetch(`${API_BASE}/daily/answer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ date, guesses })
    })
    return response.json()
  },

  searchRuns: async (query, date) => {
    if (!query || query.length < 1) return { success: true, data: [] }
    const params = new window.URLSearchParams({ q: query })
    if (date) params.set('date', date)
    const response = await fetch(`${API_BASE}/runs/search?${params}`)
    if (!response.ok) throw new Error('Failed to search runs')
    return response.json()
  },

  getAllRuns: async (date) => {
    const query = date ? `?date=${date}` : ''
    const response = await fetch(`${API_BASE}/runs${query}`)
    if (!response.ok) throw new Error('Failed to fetch runs')
    return response.json()
  },

  // previewKey opens a day that is not out yet (a private preview).
  getRound2: async (date, previewKey) => {
    const response = await fetch(`${API_BASE}/round2?date=${date}`, {
      headers: previewKey ? { 'X-Preview-Key': previewKey } : {}
    })
    if (!response.ok) throw new Error('Failed to load round 2')
    return response.json()
  },

  // The dates with a round 2 and each game's type, newest first.
  listRound2: async () => {
    const response = await fetch(`${API_BASE}/round2/list`)
    if (!response.ok) throw new Error('Failed to load the round 2 games')
    return response.json()
  },

  // guesses: run ids, oldest first. finished asks for the answers too.
  checkRound2: async (date, guesses, finished = false, previewKey) => {
    const response = await fetch(`${API_BASE}/round2/check`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(previewKey ? { 'X-Preview-Key': previewKey } : {})
      },
      body: JSON.stringify({ date, guesses, finished })
    })
    if (!response.ok) throw new Error('Failed to check round 2')
    return response.json()
  },

  // The answers below come back as { success: false, error } on failure,
  // so the page can show the reason.
  getLeaderboard: async (date, round, token, hideBabies = false) => {
    const response = await fetch(
      `${API_BASE}/leaderboard?date=${date}&round=${round}${hideBabies ? '&hideBabies=1' : ''}`,
      { headers: token ? { 'X-Player-Token': token } : {} }
    )
    return response.json()
  },

  submitResult: async ({ date, round, guesses, seconds, baby }, token) => {
    const response = await fetch(`${API_BASE}/leaderboard`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-Token': token },
      body: JSON.stringify({ date, round, guesses, seconds, baby })
    })
    return response.json()
  },

  setPlayerName: async (name, token) => {
    const response = await fetch(`${API_BASE}/leaderboard/player`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-Player-Token': token },
      body: JSON.stringify({ name })
    })
    return response.json()
  }
}
