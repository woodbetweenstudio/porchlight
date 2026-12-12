import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import App from '../src/App'

beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ features: [
    { id: 'x', properties: { event: 'Extreme Heat Warning', severity: 'Severe', headline: 'Extreme Heat Warning until 8 PM CDT', ends: null, expires: null } },
  ] }), { status: 200 })))
  vi.stubGlobal('confirm', () => true)
})

describe('demo walkthrough', () => {
  it('opens the demo circle, starts a round from a live alert, and records check-ins', async () => {
    render(<App />)
    fireEvent.click(await screen.findByText('Maple Street Neighbors'))
    fireEvent.click(await screen.findByRole('button', { name: 'Start check-in round' }))
    // Heat: power-dependent neighbors float to the top.
    await screen.findByRole('heading', { name: /Extreme Heat Warning check-in/ })
    const items = screen.getAllByRole('listitem')
    expect(items[0].textContent).toMatch(/June P\.|Nguyen/)
    fireEvent.click(within(items[0]).getByRole('button', { name: 'Safe' }))
    await waitFor(() => expect(screen.getByText(/reached/).previousSibling?.textContent).toBe('14%'))
    fireEvent.click(within(items[1]).getByRole('button', { name: 'Needs help' }))
    await waitFor(() => expect(screen.getByText('need help').previousSibling?.textContent).toBe('1'))
    fireEvent.click(screen.getByRole('button', { name: 'Close round' }))
    expect(await screen.findByText(/Round closed/)).toBeTruthy()
  })

  it('shows a friendly message when the weather service is down', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('nope', { status: 503 })))
    render(<App />)
    fireEvent.click(await screen.findByText('Maple Street Neighbors'))
    expect(await screen.findByText(/Couldn't load weather alerts/)).toBeTruthy()
  })
})
