/**
 * Welke onderdelen van het dataloket zijn geconfigureerd?
 *
 * Achtergrond: het campagnedashboard is begonnen als een publieke pagina zonder
 * database. Het dataloket mocht dat niet stukmaken zolang Supabase, de dataverbinding en
 * de Claude-sleutel nog niet waren ingesteld. Daarom wordt overal expliciet
 * gecontroleerd of iets geconfigureerd is, en toont de chat anders een nette uitleg in
 * plaats van te crashen.
 *
 * Publiek is het dashboard niet meer: de inlog ligt sinds `lib/toegang.ts` over de héle
 * app. Ontbreekt Supabase, dan kan niemand inloggen en blijft alles dicht — het
 * inlogscherm vertelt dan wat er mist.
 */

export function isSupabaseGeconfigureerd(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}

/** OpenAI (ChatGPT) — gebruikt door de landingspagina-audit op Monitoren → Landingspagina. */
export function isChatGPTGeconfigureerd(): boolean {
  return Boolean(process.env.CHATGPT_KEY);
}

export function isClaudeGeconfigureerd(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

export function isDataverbindingGeconfigureerd(): boolean {
  return Boolean(process.env.DATAQUERY_DATABASE_URL);
}

export interface ChatGereedheid {
  gereed: boolean;
  /** Wat er nog ontbreekt, in mensentaal — wordt in de UI getoond. */
  ontbreekt: string[];
}

export function chatGereedheid(): ChatGereedheid {
  const ontbreekt: string[] = [];
  if (!isSupabaseGeconfigureerd()) {
    ontbreekt.push(
      "Supabase (NEXT_PUBLIC_SUPABASE_URL en NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) — nodig voor inloggen",
    );
  }
  if (!isDataverbindingGeconfigureerd()) {
    ontbreekt.push(
      "DATAQUERY_DATABASE_URL — de read-only databaseverbinding waarop de vragen draaien",
    );
  }
  if (!isClaudeGeconfigureerd()) {
    ontbreekt.push("ANTHROPIC_API_KEY — de sleutel voor de Claude API");
  }
  return { gereed: ontbreekt.length === 0, ontbreekt };
}

/**
 * De koppeling met Windsor.ai (advertentie-, post- en accountdata voor "Kanalen").
 *
 * Los van `isDataverbindingGeconfigureerd()`: het dashboard leest de Windsor-data uit
 * dezelfde Postgres als de chat, maar de sleutel is alleen nodig voor de nachtelijke
 * sync. Staan de tabellen al vol en is de sleutel weg, dan blijven de pagina's gewoon
 * werken — ze lopen alleen achter.
 */
export function isWindsorGeconfigureerd(): boolean {
  return Boolean(process.env.WINDSOR_API_KEY);
}

/**
 * De koppeling met de Selligent-export op Azure Blob Storage (tabblad Kanalen → Selligent).
 *
 * Twee manieren, en de eerste is de veilige: `SELLIGENT_BLOB_URL` is een SAS-URL met
 * alleen leesrecht op dit ene pad en een einddatum, `SELLIGENT_AZURE_CONNECTION_STRING`
 * is de accountsleutel waarmee je het hele storage-account kunt lezen én schrijven. Staat
 * de SAS-URL er, dan gebruikt de app die.
 *
 * Deze check staat hier en niet alleen in `lib/selligent/verbinding.ts` omdat die module
 * `node:crypto` importeert voor het ondertekenen; dit bestand blijft vrij van
 * server-only imports zodat de UI de stand ook mag opvragen.
 */
export function isSelligentGeconfigureerd(): boolean {
  return Boolean(
    process.env.SELLIGENT_BLOB_URL || process.env.SELLIGENT_AZURE_CONNECTION_STRING,
  );
}

/**
 * De koppeling voor Tools → Selligent mail: het bestand met verzendingen, opens en kliks per
 * mail per dag (`output/autoline/dashboard.csv`). Zelfde storage-account als de klantenexport.
 * Een SAS-URL geldt voor één bestand, dus die van de klantenexport (`SELLIGENT_BLOB_URL`) telt
 * hier niet: of een eigen `SELLIGENT_MAIL_BLOB_URL`, of de connection string.
 */
export function isSelligentMailGeconfigureerd(): boolean {
  return Boolean(
    process.env.SELLIGENT_MAIL_BLOB_URL || process.env.SELLIGENT_AZURE_CONNECTION_STRING,
  );
}
