import { SPORTS, DIVISIONS_BY_SPORT, getYearOptions } from './bracketUtils';

export default function BracketSelector({ sport, division, year, onChange, loading }) {
  const divisions = DIVISIONS_BY_SPORT[sport] || [];
  const years = getYearOptions(sport);

  function handleSportChange(e) {
    const newSport = e.target.value;
    const newDivisions = DIVISIONS_BY_SPORT[newSport] || [];
    const divExists = newDivisions.some((d) => d.value === division);
    const newDivision = divExists ? division : newDivisions[0]?.value || '';
    // Clamp year to available range for the new sport
    const newYears = getYearOptions(newSport);
    const newYear = newYears.includes(year) ? year : newYears[0];
    onChange({
      sport: newSport,
      division: newDivision,
      year: newYear,
    });
  }

  function handleDivisionChange(e) {
    onChange({ sport, division: e.target.value, year });
  }

  function handleYearChange(e) {
    onChange({ sport, division, year: Number(e.target.value) });
  }

  return (
    <div className="bracket-selector">
      <div className="selector-group">
        <label htmlFor="sport-select">Sport</label>
        <select
          id="sport-select"
          value={sport}
          onChange={handleSportChange}
          disabled={loading}
        >
          {SPORTS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      <div className="selector-group">
        <label htmlFor="division-select">Division</label>
        <select
          id="division-select"
          value={division}
          onChange={handleDivisionChange}
          disabled={loading}
        >
          {divisions.map((d) => (
            <option key={d.value} value={d.value}>
              {d.label}
            </option>
          ))}
        </select>
      </div>

      <div className="selector-group">
        <label htmlFor="year-select">Year</label>
        <select
          id="year-select"
          value={year}
          onChange={handleYearChange}
          disabled={loading}
        >
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
