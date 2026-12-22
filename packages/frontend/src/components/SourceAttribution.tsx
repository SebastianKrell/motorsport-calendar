import type { Language } from '../i18n';

export function SourceAttribution({ language }: { language: Language }) {
  if (language === 'en') {
    return (
      <p>
        Race dates: <a href="https://toomuchracing.com">toomuchracing.com</a> (licensed under{' '}
        <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA</a>) and{' '}
        <a href="https://github.com/sportstimes/f1">sportstimes/f1</a> (MIT, Formula 1 and Formula E). Session times: official
        websites of <a href="https://www.nuerburgring-langstrecken-serie.de">NLS</a>,{' '}
        <a href="https://www.fiawec.com">WEC</a>, <a href="https://www.britishgt.com">British GT</a>,{' '}
        <a href="https://dtm.com">DTM</a>, <a href="https://www.lemanscup.com">Michelin Le Mans Cup</a>,{' '}
        <a href="https://supergt.net/en/calendar">Super GT</a>, SRO series, and{' '}
        <a href="https://raceweek.io">raceweek.io</a> for IMSA. Additional event schedules: the official{' '}
        <a href="https://1000kmnuerburgring.de/besucher/">ADAC 1000 km Nürburgring</a> and{' '}
        <a href="https://www.goodwood.com/motorsport/festival-of-speed/">Goodwood Festival of Speed</a> websites. Flag icons:{' '}
        <a href="https://github.com/jdecked/twemoji">Twemoji</a> (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>).
      </p>
    );
  }

  return (
    <p>
      Renntermine: <a href="https://toomuchracing.com">toomuchracing.com</a> (lizenziert unter{' '}
      <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA</a>) und{' '}
      <a href="https://github.com/sportstimes/f1">sportstimes/f1</a> (MIT, Formel 1 und Formel E). Session-Zeiten: offizielle
      Seiten von <a href="https://www.nuerburgring-langstrecken-serie.de">NLS</a>,{' '}
      <a href="https://www.fiawec.com">WEC</a>, <a href="https://www.britishgt.com">British GT</a>,{' '}
      <a href="https://dtm.com">DTM</a>, <a href="https://www.lemanscup.com">Michelin Le Mans Cup</a>,{' '}
      <a href="https://supergt.net/en/calendar">Super GT</a>, den SRO-Serien sowie{' '}
      <a href="https://raceweek.io">raceweek.io</a> für IMSA. Weitere Veranstaltungspläne: die offiziellen Seiten von{' '}
      <a href="https://1000kmnuerburgring.de/besucher/">ADAC 1000 km Nürburgring</a> und{' '}
      <a href="https://www.goodwood.com/motorsport/festival-of-speed/">Goodwood Festival of Speed</a>. Flaggen-Icons:{' '}
      <a href="https://github.com/jdecked/twemoji">Twemoji</a> (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>).
    </p>
  );
}
