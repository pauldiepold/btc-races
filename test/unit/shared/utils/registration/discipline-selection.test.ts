import { describe, expect, it } from 'vitest'
import {
  competitionsByDiscipline,
  disciplineOptions,
  previousSelection,
  sameDisciplines,
  selectionIssue,
  setAgeClass,
  toggleDiscipline,
  type Athlete,
  type DisciplineOption,
} from '~~/shared/utils/registration/discipline-selection'

type Pair = { discipline: string, ageClass: string }

const competition = (disziplinNew: string, klasseNew: string) =>
  ({ disziplin: disziplinNew, klasse: klasseNew, disziplinNew, klasseNew })

// 28 Jahre im Wettkampfjahr → Hauptklasse
const man = { birthYear: 1998, gender: 'm' } as const
const base = { athlete: man, eventDate: '2026-05-16' }

describe('competitionsByDiscipline', () => {
  it('lists every discipline once with its age classes, both in canonical order', () => {
    expect(competitionsByDiscipline([
      competition('S10K', 'M'),
      competition('L800', 'W'),
      competition('L800', 'M40'),
      competition('L800', 'M'),
      // Zeitläufe: LADV nennt dieselbe Disziplin und Klasse mehrfach
      competition('L800', 'M'),
    ])).toEqual([
      { discipline: 'L800', label: '800 m', ageClasses: ['M', 'M40', 'W'] },
      { discipline: 'S10K', label: '10 km Straße', ageClasses: ['M'] },
    ])
  })

  it('is empty without competitions', () => {
    expect(competitionsByDiscipline([])).toEqual([])
  })
})

describe('disciplineOptions', () => {
  it('lists every discipline once in canonical order, with its age classes in canonical order', () => {
    const options = disciplineOptions({
      ...base,
      wettbewerbe: [
        competition('S10K', 'M'),
        competition('L800', 'W'),
        competition('L800', 'M40'),
        competition('L800', 'M'),
        // Zeitläufe: LADV nennt dieselbe Disziplin und Klasse mehrfach
        competition('L800', 'M'),
      ],
    })
    expect(options.map(o => [o.discipline, o.label, o.ageClasses.map(a => a.value)])).toEqual([
      ['L800', '800 m', ['M', 'M40', 'W']],
      ['S10K', '10 km Straße', ['M']],
    ])
    expect(options[0]!.ageClasses[0]).toEqual({ value: 'M', label: 'Männer', offered: true })
  })

  describe('default age class', () => {
    const defaultFor = (classes: string[], athlete: Athlete, eventDate: string | null = '2026-05-16') =>
      disciplineOptions({ athlete, eventDate, wettbewerbe: classes.map(c => competition('L800', c)) })[0]!.defaultAgeClass

    it('is the class the athlete has in the year of the event', () => {
      expect(defaultFor(['MJU20', 'M', 'M35'], man)).toBe('M')
      // 34 im Jahr 2026, 35 im Jahr 2027
      expect(defaultFor(['M', 'M35'], { birthYear: 1992, gender: 'm' }, '2027-05-16')).toBe('M35')
    })

    it('falls back to the open class for masters athletes', () => {
      expect(defaultFor(['M', 'W'], { birthYear: 1980, gender: 'w' })).toBe('W')
    })

    it('stays empty when no class fits or birth year or gender are unknown', () => {
      expect(defaultFor(['W'], man)).toBe('')
      expect(defaultFor(['M', 'W'], { birthYear: null, gender: 'm' })).toBe('')
      expect(defaultFor(['M', 'W'], { birthYear: 1998, gender: null })).toBe('')
    })
  })

  describe('kept disciplines', () => {
    const wettbewerbe = [competition('L800', 'M'), competition('L1K5', 'M')]

    it('adds a discipline that is no longer offered and marks it', () => {
      const options = disciplineOptions({ ...base, wettbewerbe, keep: [{ discipline: 'S10K', ageClass: 'M35' }] })
      expect(options.map(o => [o.discipline, o.offered])).toEqual([['L800', true], ['L1K5', true], ['S10K', false]])
      expect(options[2]!.ageClasses).toEqual([{ value: 'M35', label: 'M35', offered: false }])
      // Es gibt nichts zu wählen: Beim Wieder-Auswählen gilt der alte Wert.
      expect(options[2]!.defaultAgeClass).toBe('M35')
    })

    it('adds an age class that is no longer offered without ever suggesting it', () => {
      const athlete = { birthYear: 1990, gender: 'm' } as const
      const [option] = disciplineOptions({ ...base, athlete, wettbewerbe, keep: [{ discipline: 'L800', ageClass: 'M35' }] })
      expect(option!.offered).toBe(true)
      expect(option!.ageClasses.map(a => [a.value, a.offered])).toEqual([['M', true], ['M35', false]])
      expect(option!.defaultAgeClass).toBe('M')
    })

    it('does not list offered disciplines twice', () => {
      const keep = [{ discipline: 'L800', ageClass: 'M' }, { discipline: 'L800', ageClass: 'M' }]
      expect(disciplineOptions({ ...base, wettbewerbe, keep })).toEqual(disciplineOptions({ ...base, wettbewerbe }))
    })

    it('claims nothing about the offer when LADV lists no competitions', () => {
      const options = disciplineOptions({ ...base, wettbewerbe: [], keep: [{ discipline: 'L800', ageClass: 'M' }] })
      expect(options).toEqual([{
        discipline: 'L800',
        label: '800 m',
        offered: true,
        ageClasses: [{ value: 'M', label: 'Männer', offered: true }],
        defaultAgeClass: 'M',
      }])
      expect(disciplineOptions({ ...base, wettbewerbe: [] })).toEqual([])
    })
  })
})

describe('previousSelection', () => {
  const options = (keep: Pair[], athlete: Athlete = man) => disciplineOptions({
    athlete,
    eventDate: '2026-05-16',
    wettbewerbe: [competition('L800', 'M'), competition('L800', 'M35'), competition('L1K5', 'M')],
    keep,
  })
  const previous = (pairs: Pair[], athlete?: Athlete) => previousSelection(pairs, options(pairs, athlete))

  it('selects former disciplines with their former age class', () => {
    const pairs = [{ discipline: 'L1K5', ageClass: 'M' }, { discipline: 'L800', ageClass: 'M35' }]
    expect(previous(pairs)).toEqual(pairs)
  })

  it('leaves out disciplines that are no longer offered', () => {
    expect(previous([{ discipline: 'S10K', ageClass: 'M' }, { discipline: 'L800', ageClass: 'M' }]))
      .toEqual([{ discipline: 'L800', ageClass: 'M' }])
  })

  it('replaces an age class that is no longer offered with the fitting one', () => {
    expect(previous([{ discipline: 'L1K5', ageClass: 'M35' }])).toEqual([{ discipline: 'L1K5', ageClass: 'M' }])
    expect(previous([{ discipline: 'L1K5', ageClass: 'M35' }], { birthYear: null, gender: null }))
      .toEqual([{ discipline: 'L1K5', ageClass: '' }])
  })

  it('selects a discipline only once', () => {
    expect(previous([{ discipline: 'L800', ageClass: 'M' }, { discipline: 'L800', ageClass: 'M35' }]))
      .toEqual([{ discipline: 'L800', ageClass: 'M' }])
  })

  it('keeps everything when LADV lists no competitions', () => {
    const pairs = [{ discipline: 'S10K', ageClass: 'M' }]
    expect(previousSelection(pairs, disciplineOptions({ ...base, wettbewerbe: [], keep: pairs }))).toEqual(pairs)
  })
})

describe('changing the selection', () => {
  const [l800, l1k5] = disciplineOptions({
    ...base,
    wettbewerbe: [competition('L800', 'M'), competition('L800', 'M35'), competition('L1K5', 'W')],
  }) as [DisciplineOption, DisciplineOption]

  it('adds a discipline with its default age class and removes it again', () => {
    const one = toggleDiscipline([], l800)
    expect(one).toEqual([{ discipline: 'L800', ageClass: 'M' }])
    const two = toggleDiscipline(one, l1k5)
    expect(two).toEqual([{ discipline: 'L800', ageClass: 'M' }, { discipline: 'L1K5', ageClass: '' }])
    expect(toggleDiscipline(two, l800)).toEqual([{ discipline: 'L1K5', ageClass: '' }])
  })

  it('changes the age class of one discipline', () => {
    const pairs = [{ discipline: 'L800', ageClass: 'M' }, { discipline: 'L1K5', ageClass: '' }]
    expect(setAgeClass(pairs, 'L800', 'M35'))
      .toEqual([{ discipline: 'L800', ageClass: 'M35' }, { discipline: 'L1K5', ageClass: '' }])
  })

  it('treats duplicate entries of a discipline as one', () => {
    const pairs = [{ discipline: 'L800', ageClass: 'M' }, { discipline: 'L800', ageClass: 'M35' }]
    expect(toggleDiscipline(pairs, l800)).toEqual([])
    expect(setAgeClass(pairs, 'L800', 'M35')).toEqual([{ discipline: 'L800', ageClass: 'M35' }])
  })
})

describe('selectionIssue', () => {
  it('names what is missing before the selection can be sent', () => {
    expect(selectionIssue([])).toBe('Wähle mindestens eine Disziplin')
    expect(selectionIssue([{ discipline: 'L800', ageClass: 'M' }, { discipline: 'L1K5', ageClass: '' }]))
      .toBe('Wähle eine Altersklasse für 1.500 m')
    expect(selectionIssue([{ discipline: 'L800', ageClass: 'M' }])).toBeNull()
  })
})

describe('sameDisciplines', () => {
  const l800 = { discipline: 'L800', ageClass: 'M' }
  const l1k5 = { discipline: 'L1K5', ageClass: 'M' }

  it('ignores the order', () => {
    expect(sameDisciplines([l800, l1k5], [l1k5, l800])).toBe(true)
    expect(sameDisciplines([], [])).toBe(true)
  })

  it('notices added, removed and changed entries', () => {
    expect(sameDisciplines([l800], [l800, l1k5])).toBe(false)
    expect(sameDisciplines([l800, l1k5], [l800])).toBe(false)
    expect(sameDisciplines([l800], [{ ...l800, ageClass: 'M35' }])).toBe(false)
  })
})
