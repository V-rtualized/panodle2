import React, { useState, useEffect, useRef, useCallback } from 'react'
import { api } from '../../../../services/api'
import { DifficultyIcon } from '../../../../utils/difficultyUtils'

// A typed name can be submitted with Enter only when exactly one run has it.
// Runs that share a name (split by difficulty) must be picked from the list.
const uniqueExactMatch = (results, text) => {
  const matches = results.filter(
    (run) => run.name.toLowerCase() === text.trim().toLowerCase()
  )
  return matches.length === 1 ? matches[0] : null
}

const countByName = (runs) =>
  runs.reduce(
    (counts, run) => counts.set(run.name, (counts.get(run.name) ?? 0) + 1),
    new Map()
  )

const SearchInput = ({ onSubmit, disabled, query, onQueryChange, date }) => {
  const [results, setResults] = useState([])
  const [selectedIndex, setSelectedIndex] = useState(-1)
  const [isOpen, setIsOpen] = useState(false)
  const inputRef = useRef(null)
  const dropdownRef = useRef(null)

  const handleSelect = useCallback(
    (runId) => {
      setResults([])
      setIsOpen(false)
      setSelectedIndex(-1)
      onSubmit(runId)
    },
    [onSubmit]
  )

  useEffect(() => {
    const searchRuns = async () => {
      if (query.length < 1) {
        setResults([])
        setIsOpen(false)
        return
      }

      try {
        const response = await api.searchRuns(query, date)
        if (response.success) {
          setResults(response.data)
          setIsOpen(response.data.length > 0)
        }
      } catch (error) {
        console.error('Search error:', error)
        setResults([])
      }
    }

    const debounce = setTimeout(searchRuns, 200)
    return () => clearTimeout(debounce)
  }, [query, date])

  const handleKeyDown = useCallback(
    (e) => {
      if (!isOpen && e.key === 'Enter' && query.trim()) {
        const match = uniqueExactMatch(results, query)
        if (match) handleSelect(match.id)
        else if (results.length > 0) setIsOpen(true)
        return
      }

      if (!isOpen) return

      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setSelectedIndex((prev) =>
          prev < results.length - 1 ? prev + 1 : prev
        )
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setSelectedIndex((prev) => (prev > 0 ? prev - 1 : -1))
      } else if (e.key === 'Enter') {
        e.preventDefault()
        const choice =
          results[selectedIndex] ?? uniqueExactMatch(results, query)
        if (choice) handleSelect(choice.id)
      } else if (e.key === 'Escape') {
        setIsOpen(false)
      }
    },
    [isOpen, query, results, selectedIndex, handleSelect]
  )

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      <input
        ref={inputRef}
        className="retro-input"
        type="text"
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Type a run name..."
        disabled={disabled}
        style={{
          width: '100%',
          opacity: disabled ? 0.5 : 1,
          cursor: disabled ? 'not-allowed' : 'text'
        }}
      />

      {isOpen && results.length > 0 && (
        <SearchResults
          results={results}
          selectedIndex={selectedIndex}
          onSelect={handleSelect}
          onHover={setSelectedIndex}
          dropdownRef={dropdownRef}
        />
      )}
    </div>
  )
}

const SearchResults = ({
  results,
  selectedIndex,
  onSelect,
  onHover,
  dropdownRef
}) => {
  const nameCounts = countByName(results)
  return (
    <div
      ref={dropdownRef}
      style={{
        position: 'absolute',
        zIndex: 1000,
        width: '100%',
        marginTop: '8px',
        background: 'rgba(51, 65, 85, 0.95)',
        backdropFilter: 'blur(10px)',
        border: '3px solid #475569',
        borderRadius: '16px',
        maxHeight: '300px',
        overflowY: 'auto',
        boxShadow: '0 8px 20px rgba(0,0,0,0.4)'
      }}>
      {results.map((run, index) => (
        <div
          key={run.id}
          onClick={() => onSelect(run.id)}
          style={{
            padding: '12px 20px',
            cursor: 'pointer',
            background:
              index === selectedIndex
                ? 'linear-gradient(135deg, #3b82f6 0%, #60a5fa 100%)'
                : 'transparent',
            color: index === selectedIndex ? '#fff' : '#e2e8f0',
            transition: 'all 0.2s',
            borderBottom:
              index < results.length - 1
                ? '1px solid rgba(71, 85, 105, 0.5)'
                : 'none'
          }}
          onMouseEnter={() => onHover(index)}>
          <div
            style={{
              fontWeight: '700',
              fontSize: '16px',
              marginBottom: '4px'
            }}>
            {run.name}
            {nameCounts.get(run.name) > 1 && (
              <span style={{ fontWeight: '500', opacity: 0.85 }}>
                {' '}
                ({run.difficulty})
              </span>
            )}
          </div>
          <div
            style={{
              fontSize: '13px',
              opacity: 0.8,
              color: index === selectedIndex ? '#e0e7ff' : '#94a3b8',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}>
            <span>{run.lift}</span>
            <span>•</span>
            <span>{run.zone}</span>
            <span>•</span>
            <DifficultyIcon difficulty={run.difficulty} size={14} />
          </div>
        </div>
      ))}
    </div>
  )
}

export default SearchInput
