import React, { useMemo } from 'react';
import { CLUB_YEARS, CLUB_YEAR_BY_KEY, parseSeasonStartYear } from '../data/catalog';
import { CLUBS, LEAGUES, LEAGUE_ORDER } from '../data/leaguesMeta';
import { ClubYearMeta, LeagueId } from '../types/game';

interface ClubYearPickerProps {
  value: string;
  onChange: (cyKey: string) => void;
  ariaPrefix: string;
  compact?: boolean;
}

export const ClubYearPicker: React.FC<ClubYearPickerProps> = ({
  value,
  onChange,
  ariaPrefix,
  compact = false,
}) => {
  const { groupedByLeague, seasonsByClub } = useMemo(() => {
    const byClub = new Map<string, ClubYearMeta[]>();
    for (const cy of CLUB_YEARS) {
      const list = byClub.get(cy.clubId);
      if (list) list.push(cy);
      else byClub.set(cy.clubId, [cy]);
    }
    for (const [, list] of byClub) {
      list.sort(
        (a, b) =>
          parseSeasonStartYear(b.season, b.year) - parseSeasonStartYear(a.season, a.year)
      );
    }

    const byLeague = new Map<LeagueId, { clubId: string; name: string; count: number }[]>();
    for (const lid of LEAGUE_ORDER) byLeague.set(lid, []);
    for (const [clubId, list] of byClub) {
      const club = CLUBS[clubId];
      const lid = club?.leagueId || list[0]?.leagueId || 'EPL';
      const arr = byLeague.get(lid);
      if (arr) {
        arr.push({
          clubId,
          name: club?.name || clubId,
          count: list.length,
        });
      }
    }
    for (const [, arr] of byLeague) {
      arr.sort((a, b) => a.name.localeCompare(b.name, 'ko'));
    }

    return {
      groupedByLeague: LEAGUE_ORDER.map((lid) => ({
        leagueId: lid,
        leagueName: LEAGUES[lid].name,
        clubs: byLeague.get(lid) || [],
      })).filter((g) => g.clubs.length > 0),
      seasonsByClub: byClub,
    };
  }, []);

  const selectedMeta = CLUB_YEAR_BY_KEY[value] || CLUB_YEARS[0];
  const activeClubId = selectedMeta?.clubId || CLUB_YEARS[0]?.clubId || 'MUN';
  const clubSeasons = seasonsByClub.get(activeClubId) || [];
  const activeSeasonKey = clubSeasons.some((cy) => cy.key === value)
    ? value
    : clubSeasons[0]?.key || value;

  const handleClubChange = (nextClubId: string) => {
    const list = seasonsByClub.get(nextClubId);
    if (list && list.length > 0) {
      onChange(list[0].key);
    }
  };

  return (
    <div className="cy-picker-row">
      <select
        aria-label={`${ariaPrefix} 구단 선택`}
        className="select-input sm"
        value={activeClubId}
        onChange={(e) => handleClubChange(e.target.value)}
      >
        {groupedByLeague.map((group) => (
          <optgroup key={group.leagueId} label={group.leagueName}>
            {group.clubs.map((c) => (
              <option key={c.clubId} value={c.clubId}>
                {c.name} ({c.count}시즌)
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <select
        aria-label={`${ariaPrefix} 시즌 선택`}
        className="select-input sm"
        value={activeSeasonKey}
        onChange={(e) => onChange(e.target.value)}
      >
        {clubSeasons.map((cy) => (
          <option key={cy.key} value={cy.key}>
            {compact
              ? `${cy.season} (OVR ~${cy.avgBaseOvr})`
              : `${cy.season} · ${cy.subtitle} (OVR ~${cy.avgBaseOvr})`}
          </option>
        ))}
      </select>
    </div>
  );
};
