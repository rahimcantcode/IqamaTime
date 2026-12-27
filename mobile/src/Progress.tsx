import { useState } from 'react'
import { Platform, Pressable, Text, View, StyleSheet } from 'react-native'
import { Image } from 'expo-image'
import Svg, { Circle } from 'react-native-svg'
import { ALL_PRAYERS } from '../../lib/prayer-utils'
import { art, Button, forest, Icon, muted, s, sage, gold } from './ui'
import { days, calendarWeek, score, streak } from './history'
import { nextFriday } from '../../lib/friday'
import { ProfileCard, type Book } from './Account'

function Ring({ n, size }: { n: number; size: number }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
        <Circle cx="50" cy="50" r="44" fill="white" stroke="#e8e9dd" strokeWidth={10} />
        {n > 0 && (
          <Circle
            cx="50"
            cy="50"
            r="44"
            fill="none"
            stroke="#C8A951"
            strokeWidth={10}
            strokeDasharray={[(88 * Math.PI * n) / 5, 88 * Math.PI]}
            transform="rotate(-90 50 50)"
          />
        )}
      </Svg>
      <Text style={size > 60 ? s.name : s.label}>{n}/5</Text>
      {size > 60 && <Text style={s.note}>Today</Text>}
    </View>
  )
}
export function Progress({ today, book }: { today: string; book: Book }) {
  const [chosen, choose] = useState(today)
  const [editing, edit] = useState(false)
  const [show, expand] = useState(true)
  const { history, blocked, session } = book
  const dates = days(today, 7).reverse()
  const date = dates.includes(chosen) ? chosen : today
  const week = calendarWeek(today)
  const n = score(history[today])
  const total = week.reduce((a, d) => a + score(history[d]), 0)
  const pct = Math.round((total * 100) / 35)
  const done = (day: string, i: number) => !!(history[day] & (1 << i))
  const names = ALL_PRAYERS.map((p) => p.displayName)
  const logged = names.filter((_, i) => done(today, i))
  const next = names.find((_, i) => !done(today, i))
  return (
    <>
      <Text style={s.title}>Progress</Text>
      <Text style={s.note}>Private masjid check-ins · Dallas time</Text>
      <ProfileCard book={book} />
      {book.session && book.blocked && !book.busy && book.error ? (
        <Button label="Try again" onPress={() => void book.sync()} />
      ) : (
        <>
          <View
            style={[
              s.card,
              s.row,
              { backgroundColor: forest, overflow: 'hidden', paddingVertical: 22 },
            ]}
          >
            <Image
              source={art.lattice}
              style={[StyleSheet.absoluteFill, { opacity: 0.075 }]}
              contentFit="cover"
            />
            <Ring n={n} size={82} />
            <View style={[s.flex, { gap: 6 }]}>
              <Text style={[s.label, { color: '#F4D495' }]}>
                {session ? '@' + session.username : 'Today at the masjid'}
              </Text>
              <Text style={[s.name, s.white]}>
                {n === 5
                  ? 'Complete day, mashaAllah'
                  : 5 - n + (n === 4 ? ' prayer left today' : ' prayers left today')}
              </Text>
              <Text style={[s.note, s.white]}>
                {n
                  ? 'Logged · ' + logged.join(', ')
                  : 'Nothing logged yet. Add prayers as you complete them.'}
              </Text>
              {next && <Text style={[s.note, { color: '#F4D495' }]}>Next to log · {next}</Text>}
            </View>
          </View>
          <View style={s.row}>
            {(['Streak', 'Today', 'Week'] as const).map((title, i) => (
              <View
                key={title}
                style={[s.card, s.flex, { paddingHorizontal: 4, alignItems: 'center', gap: 6 }]}
              >
                <Icon
                  name={(['zap', 'check-circle', 'calendar'] as const)[i]}
                  size={19}
                  color={i ? forest : gold}
                />
                <Text style={s.heading}>{[streak(history, today), n + '/5', pct + '%'][i]}</Text>
                <Text style={s.note}>{title}</Text>
              </View>
            ))}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: show }}
            style={[s.spread, { minHeight: 44 }]}
            onPress={() => expand(!show)}
          >
            <Text style={s.name}>Edit today’s masjid prayers</Text>
            <Icon name={show ? 'chevron-up' : 'chevron-down'} color={forest} size={20} />
          </Pressable>
          {show && (
            <>
              <View style={[s.row, { gap: 4 }]}>
                {dates.map((day) => {
                  const d = new Date(day + 'T12:00:00Z'),
                    selected = day === date
                  return (
                    <Pressable
                      key={day}
                      accessibilityRole="button"
                      accessibilityLabel={day}
                      accessibilityState={{ selected }}
                      onPress={() => choose(day)}
                      style={[
                        s.flex,
                        {
                          alignItems: 'center',
                          paddingVertical: 10,
                          gap: 6,
                          backgroundColor: selected ? forest : sage,
                          borderRadius: 16,
                        },
                      ]}
                    >
                      <Text style={[s.note, selected && s.white]}>
                        {d.toLocaleDateString('en-US', {
                          weekday: 'short',
                          timeZone: 'America/Chicago',
                        })}
                      </Text>
                      <Text style={[s.name, selected && s.white]}>{d.getUTCDate()}</Text>
                      <View
                        style={{
                          height: 5,
                          width: 5,
                          borderRadius: 3,
                          backgroundColor: history[day]
                            ? selected
                              ? '#F4D495'
                              : forest
                            : 'transparent',
                        }}
                      />
                    </Pressable>
                  )
                })}
              </View>
              <View style={s.spread}>
                <Text style={s.heading}>{date === today ? 'Today' : date}</Text>
                <Text style={s.name}>{score(history[date])} / 5</Text>
              </View>
              <View style={s.panel}>
                {ALL_PRAYERS.map((p, i) => (
                  <Pressable
                    key={p.key}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: done(date, i) }}
                    disabled={blocked}
                    onPress={() => void book.check(date, i)}
                    style={[s.item, s.spread, done(date, i) && { backgroundColor: sage }]}
                  >
                    <Text style={s.name}>
                      {i === 1 && date === nextFriday(date) ? 'Dhuhr / Jumu’ah' : p.displayName}
                    </Text>
                    <View style={s.row}>
                      <Text style={s.note}>{done(date, i) ? 'Logged' : 'Tap to log'}</Text>
                      <Icon
                        name={done(date, i) ? 'check-circle' : 'circle'}
                        color={done(date, i) ? forest : muted}
                        size={22}
                      />
                    </View>
                  </Pressable>
                ))}
              </View>
            </>
          )}
          <View style={s.spread}>
            <Text style={[s.heading, s.flex]}>Weekly Rhythm</Text>
            <Button label={editing ? 'Done' : 'Edit week'} onPress={() => edit(!editing)} />
          </View>
          <View style={s.panel}>
            <View style={s.item}>
              <View style={s.spread}>
                <Text style={s.label}>Week completion</Text>
                <Text style={s.label}>
                  {total}/35 · {pct}%
                </Text>
              </View>
              <View style={{ height: 7, backgroundColor: sage, borderRadius: 10 }}>
                <View
                  style={{
                    height: 7,
                    backgroundColor: forest,
                    borderRadius: 10,
                    width: (pct + '%') as `${number}%`,
                  }}
                />
              </View>
            </View>
            {week.map((day, i) => {
              const count = score(history[day])
              const mood = ['Open', 'Started', 'Started', 'Steady', 'Strong', 'Complete'][count]
              return (
                <View style={[s.item, { paddingHorizontal: 10 }]} key={day}>
                  <View style={s.row}>
                    <Ring n={count} size={48} />
                    <View style={s.flex}>
                      <Text style={s.name}>
                        {
                          [
                            'Monday',
                            'Tuesday',
                            'Wednesday',
                            'Thursday',
                            'Friday',
                            'Saturday',
                            'Sunday',
                          ][i]
                        }
                        {day === today ? ' · Today' : ''}
                      </Text>
                      <Text style={s.note}>
                        {mood} · {day.slice(5).replace('-', '/')}
                      </Text>
                    </View>
                    {count === 5 && <Icon name="check-circle" size={20} color={forest} />}
                  </View>
                  <View style={[s.row, { gap: 5 }]}>
                    {names.map((prayer, j) => (
                      <Pressable
                        key={prayer}
                        accessibilityRole="checkbox"
                        accessibilityLabel={day + ' ' + prayer}
                        accessibilityState={{ checked: done(day, j) }}
                        disabled={!editing || blocked || day > today}
                        onPress={() => void book.check(day, j)}
                        style={[
                          s.flex,
                          {
                            alignItems: 'center',
                            justifyContent: 'center',
                            minHeight: editing ? 48 : 32,
                            borderRadius: 14,
                            backgroundColor: done(day, j) ? forest : day > today ? '#f4f4f2' : sage,
                          },
                        ]}
                      >
                        <Text style={[s.label, done(day, j) && s.white]}>
                          {done(day, j) ? '✓' : prayer[0]}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              )
            })}
          </View>
          {!session && (
            <>
              <Text style={s.note}>
                {Platform.OS === 'web'
                  ? 'Guest check-ins reset on reload.'
                  : 'Guest check-ins stay in this iPhone’s Keychain for up to 90 days. Log in to use your separate synced profile.'}
              </Text>
              {!!Object.keys(history).length && (
                <Button disabled={blocked} label="Clear local progress" onPress={book.clear} />
              )}
            </>
          )}
        </>
      )}
    </>
  )
}
