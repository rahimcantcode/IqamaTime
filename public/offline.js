const select = document.querySelector('#masjid')
const list = document.querySelector('#times')
const notice = document.querySelector('#status')
const empty = notice.textContent
const day = new Intl.DateTimeFormat('en-CA',{timeZone:'America/Chicago'})
const clock = new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',hour:'numeric',minute:'2-digit'})

function showSavedTimes() {
  list.replaceChildren()
  list.hidden = select.hidden = true
  notice.textContent = empty
  try {
    const today = day.format(new Date())
    const rows = JSON.parse(localStorage.getItem('iqamatime:public-schedules:v1') || '[]')
      .filter(r => r.date === today && day.format(new Date(r.checked)) === today)
    if (!rows.length) return
    const index = Math.max(0,select.selectedIndex)
    select.replaceChildren(...rows.map(row => new Option(row.name)))
    select.selectedIndex = index < rows.length ? index : 0
    const row = rows[select.selectedIndex]
    for (const [label,value] of row.times) {
      const term = document.createElement('dt')
      const time = document.createElement('dd')
      term.textContent = label
      time.textContent = value
      list.append(term,time)
    }
    notice.textContent = 'Saved copy only. Last checked at '+clock.format(new Date(row.checked))+' Dallas time. Confirm changes with the masjid.'
    select.hidden = list.hidden = false
  } catch { /* Leave the no-data message visible. */ }
}
select.onchange = showSavedTimes
document.addEventListener('visibilitychange',showSavedTimes)
showSavedTimes()
setInterval(showSavedTimes,60000)
