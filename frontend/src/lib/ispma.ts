/**
 * The ISPMA Software Product Management Framework as taught in PMF
 * (lessons 8 to 11): seven columns of activities and the product manager's
 * role in each. Keywords decide what counts as right when you write an
 * activity yourself; an answer matches when it contains one of them.
 */

import type { StageGatePoint } from "@/lib/stage-gate";

/** Core: the product manager does it. Participation: gives input. Orchestration: steers others */
export type IspmaRole = "core" | "participation" | "orchestration";

export type IspmaActivity = StageGatePoint & {
  english: string;
  /** What the activity is about, without naming it */
  description: string;
  role: IspmaRole;
};

export type IspmaColumn = {
  id: string;
  number: number;
  title: string;
  english: string;
  lesson: string;
  points: IspmaActivity[];
};

export const ROLE_LABEL: Record<IspmaRole, string> = {
  core: "Kjerne",
  participation: "Deltar",
  orchestration: "Orkestrerer",
};

export const ISPMA: IspmaColumn[] = [
  {
    id: "strategisk-ledelse",
    number: 1,
    title: "Strategisk ledelse",
    english: "Strategic Management",
    lesson: "Leksjon 9",
    points: [
      {
        text: "Bedriftens overordnede strategi",
        english: "Corporate Strategy",
        description: "Visjon, verdier, mål og forretningsmodell på konsernnivå, gjerne fem år eller mer frem i tid",
        role: "participation",
        keywords: ["overordnet strategi", "overordnede strategi", "bedriftsstrategi", "konsernstrategi", "corporate"],
      },
      {
        text: "Porteføljestyring",
        english: "Portfolio Management",
        description: "Investeringsstrategien for alle produktene selskapet skal tilby i den strategiske tidsrammen",
        role: "participation",
        keywords: ["portefølje", "portfolio"],
      },
      {
        text: "Innovasjonsledelse",
        english: "Innovation Management",
        description: "Sørge for at nye ideer og tiltak henger sammen med strategien og blir til konkurransefortrinn",
        role: "participation",
        keywords: ["innovasjon", "innovation"],
      },
      {
        text: "Ressursforvaltning",
        english: "Resource Management",
        description: "Ha nok folk med riktig kompetanse til riktig tid for å gjennomføre strategiene",
        role: "participation",
        keywords: ["ressurs", "resource"],
      },
      {
        text: "Etterlevelsesstyring",
        english: "Compliance Management",
        description: "At produktene og utviklingen følger lover, forskrifter, standarder og regler for persondata",
        role: "participation",
        keywords: ["etterlevelse", "compliance"],
      },
      {
        text: "Markedsanalyse",
        english: "Market Analysis",
        description: "Innsikt i markedene, trendene og hva konkurrentene gjør",
        role: "core",
        keywords: ["markedsanalyse", "market analysis", "markedsinnsikt"],
      },
      {
        text: "Produktanalyse",
        english: "Product Analysis",
        description: "Følge med på hvordan produktet ligger an mot planen: kostnader mot budsjett, inntekter mot prognose og antall lisenser",
        role: "core",
        keywords: ["produktanalyse", "product analysis"],
      },
    ],
  },
  {
    id: "produktstrategi",
    number: 2,
    title: "Produktstrategi",
    english: "Product Strategy",
    lesson: "Leksjon 9",
    points: [
      {
        text: "Posisjonering og produktdefinisjon",
        english: "Positioning & Product Definition",
        description: "Hvordan produktet skal oppfattes av målgruppen og hva som skiller det fra konkurrentene",
        role: "core",
        keywords: ["posisjon", "produktdefinisjon", "positioning"],
      },
      {
        text: "Leveransemodell og tjenestestrategi",
        english: "Delivery Model & Service Strategy",
        description: "Hvordan produktet leveres til brukerne, for eksempel lisens og installasjon eller SaaS, og hvilke tjenester som følger med",
        role: "core",
        keywords: ["leveransemodell", "tjenestestrategi", "delivery model", "service strategy"],
      },
      {
        text: "Forvaltning av produktenes økosystem",
        english: "Ecosystem Management",
        description: "Forretningsnettverket og verdikjeden rundt produktet, med partnere og andre leverandører",
        role: "core",
        keywords: ["økosystem", "ecosystem"],
      },
      {
        text: "Sourcing",
        english: "Sourcing",
        description: "Hva som skal lages selv, kjøpes inn eller settes ut til andre",
        role: "core",
        keywords: ["sourcing", "outsourc", "sette ut", "kjøpe inn"],
      },
      {
        text: "Prising",
        english: "Pricing",
        description: "Sette pris på tilbudet ut fra verdien det gir og kundesegmentet",
        role: "core",
        keywords: ["pris", "pricing"],
      },
      {
        text: "Økonomistyring",
        english: "Financial Management",
        description: "Økonomiske planer for produktet med kostnadsestimater, budsjett og lønnsomhet",
        role: "core",
        keywords: ["økonomistyring", "økonomi", "financial", "finansiell"],
      },
      {
        text: "Styring av juridiske og immaterielle rettigheter",
        english: "Legal & IPR Management",
        description: "Lisenser, tjenestenivåavtaler, patenter og opphavsrett som beskytter virksomheten",
        role: "core",
        keywords: ["juridisk", "immateriell", "rettighet", "ipr", "legal", "lisens"],
      },
      {
        text: "Ytelses- og risikostyring",
        english: "Performance & Risk Management",
        description: "Måle hvor godt produktet gjør det med nøkkeltall, og reagere på problemer og risikoer",
        role: "core",
        keywords: ["ytelse", "risiko", "performance", "risk"],
      },
    ],
  },
  {
    id: "produktplanlegging",
    number: 3,
    title: "Produktplanlegging",
    english: "Product Planning",
    lesson: "Leksjon 10",
    points: [
      {
        text: "Kundeinnsikt",
        english: "Customer Insight",
        description: "Forstå kundenes behov, ønsker og atferd gjennom undersøkelser, intervjuer og data",
        role: "core",
        keywords: ["kundeinnsikt", "customer insight", "innsikt"],
      },
      {
        text: "Styring og ledelse gjennom produktenes livssyklus",
        english: "Product Life Cycle Management",
        description: "Ansvar for produktet gjennom alle fasene fra introduksjon til vekst, modning, nedgang og utfasing",
        role: "core",
        keywords: ["livssyklus", "life cycle", "lifecycle", "plcm"],
      },
      {
        text: "Veibeskrivelse for produktene",
        english: "Roadmapping",
        description: "Gjøre produktstrategien om til en rekke kommende utgivelser over ett til fem år",
        role: "core",
        keywords: ["veibeskrivelse", "veikart", "roadmap"],
      },
      {
        text: "Planlegging av nye utgivelser",
        english: "Release Planning",
        description: "Prioritere hvilken funksjonalitet som skal være med i neste versjon",
        role: "core",
        keywords: ["utgivelse", "release"],
      },
      {
        text: "Utvikling av krav til produktene",
        english: "Product Requirements Engineering",
        description: "Samle inn markedsdrevne krav fra mange interessenter og la dem styre utviklingen",
        role: "core",
        keywords: ["krav", "requirement"],
      },
    ],
  },
  {
    id: "utvikling",
    number: 4,
    title: "Utvikling",
    english: "Development",
    lesson: "Leksjon 10",
    points: [
      {
        text: "Forvaltning av programvarearkitektur",
        english: "Product Architecture Management",
        description: "Den grunnleggende strukturen som bestemmer hvordan programvaren bygges og kan utvides",
        role: "orchestration",
        keywords: ["arkitektur", "architecture"],
      },
      {
        text: "Forvaltning av utviklingsmiljø",
        english: "Development Environment Management",
        description: "Maskinvare, verktøy og prosedyrer utviklerne bruker til å designe, teste og feilsøke",
        role: "orchestration",
        keywords: ["utviklingsmiljø", "development environment", "verktøy"],
      },
      {
        text: "Utvikling",
        english: "Development Execution",
        description: "Selve utviklingsarbeidet der planene settes ut i praksis og programvaren lages",
        role: "orchestration",
        keywords: ["development execution", "gjennomføring", "utvikling", "programmering", "koding"],
      },
      {
        text: "UX Design",
        english: "User Experience Design",
        description: "Gi brukerne en god opplevelse gjennom brukerinnsikt, prototyper og brukertester",
        role: "orchestration",
        keywords: ["ux", "user experience", "brukeropplevelse", "design"],
      },
      {
        text: "Detaljert kravhåndtering",
        english: "Detailed Requirements Engineering",
        description: "Spesifisere alle detaljene som trengs for å utvikle produktet, typisk prosjektlederens ansvar",
        role: "orchestration",
        keywords: ["detaljert krav", "kravhåndtering", "detailed requirement", "krav"],
      },
      {
        text: "Kvalitetsledelse",
        english: "Quality Management",
        description: "Måle kvalitet og ha rutiner for kvalitetssikring og testing",
        role: "orchestration",
        keywords: ["kvalitet", "quality"],
      },
    ],
  },
  {
    id: "markedsforing",
    number: 5,
    title: "Markedsføring",
    english: "Marketing",
    lesson: "Leksjon 11",
    points: [
      {
        text: "Planlegging av markedsføringsaktiviteter",
        english: "Marketing Planning",
        description: "Lage og få aksept for årsplanen og budsjettet for markedsføringen",
        role: "orchestration",
        keywords: ["planlegging av markedsføring", "markedsføringsplan", "markedsplan", "marketing planning", "planlegg"],
      },
      {
        text: "Verdikommunikasjon",
        english: "Value Communication",
        description: "Formidle hva som gjør produktet unikt og verdifullt, med en verdiproposisjon",
        role: "orchestration",
        keywords: ["verdikommunikasjon", "verdi-kommunikasjon", "value communication", "verdiproposisjon", "verdi"],
      },
      {
        text: "Produktlansering",
        english: "Product Launches",
        description: "Skape oppmerksomhet når et nytt produkt eller en ny versjon kommer ut, med kampanjer og presse",
        role: "orchestration",
        keywords: ["lansering", "launch"],
      },
      {
        text: "Mulighetsledelse",
        english: "Opportunity Management",
        description: "Hele tiden lete etter nye forretningsmuligheter og gjøre dem til suksess",
        role: "orchestration",
        keywords: ["mulighet", "opportunit"],
      },
      {
        text: "Kanalforberedelse",
        english: "Channel Preparation",
        description: "Gjøre salgs- og distribusjonskanalene klare med materiell og opplæring før en utgivelse",
        role: "orchestration",
        keywords: ["kanal", "channel"],
      },
      {
        text: "Operasjonell markedsføring",
        english: "Operational Marketing",
        description: "Gjennomføre markedsplanen, måle resultatene og rette opp avvik",
        role: "orchestration",
        keywords: ["operasjonell", "operational", "gjennomføre"],
      },
    ],
  },
  {
    id: "salg",
    number: 6,
    title: "Salg og ferdigstillelse",
    english: "Sales & Fulfillment",
    lesson: "Leksjon 11",
    points: [
      {
        text: "Planlegging av salgsaktiviteter",
        english: "Sales Planning",
        description: "Salgsmål og insentiver for en periode, forankret i organisasjonen",
        role: "orchestration",
        keywords: ["planlegging av salg", "salgsplan", "sales planning", "planlegg"],
      },
      {
        text: "Styring av kundebehandlingsprosesser",
        english: "Customer Relationship Management (CRM)",
        description: "Systematisk samhandling med kunder, kanaler og partnere, og å involvere kundene i kravene",
        role: "orchestration",
        keywords: ["kundebehandling", "kunderelasjon", "crm", "customer relationship"],
      },
      {
        text: "Operasjonelt salg",
        english: "Operational Sales",
        description: "Tilbud, forhandlinger og kontrakter, og å følge opp mot salgsbudsjettet",
        role: "orchestration",
        keywords: ["operasjonelt salg", "operational sales", "salg", "tilbud", "kontrakt"],
      },
      {
        text: "Operasjonell ferdigstillelse",
        english: "Operational Fulfillment",
        description: "Jevn ordrehåndtering, distribusjon og fakturering",
        role: "orchestration",
        keywords: ["ferdigstillelse", "fulfil", "distribusjon", "ordre", "faktur"],
      },
    ],
  },
  {
    id: "tjenester",
    number: 7,
    title: "Leveransetjenester og support",
    english: "Delivery Services & Support",
    lesson: "Leksjon 11",
    points: [
      {
        text: "Planlegging og etablering av tjenester",
        english: "Service Planning & Preparation",
        description: "Plan og mål for tjenestene som skal tilbys, synkronisert med produktstrategien",
        role: "orchestration",
        keywords: ["planlegging", "etablering", "service planning", "planlegg"],
      },
      {
        text: "Leveranse av tjenester",
        english: "Service Execution",
        description: "Utføre tjenestene som planlagt, måle leveransen og rette opp avvik",
        role: "orchestration",
        keywords: ["leveranse", "service execution", "levere tjeneste"],
      },
      {
        text: "Teknisk støtte",
        english: "Technical Support",
        description: "Hjelpe kunder som får problemer med produktet, ofte delt inn i flere nivåer",
        role: "orchestration",
        keywords: ["teknisk støtte", "support", "brukerstøtte", "kundestøtte", "technical support"],
      },
      {
        text: "Driftsoperasjoner",
        english: "Operations",
        description: "Drifte programvaren for kundene, for eksempel som SaaS eller administrerte tjenester",
        role: "orchestration",
        keywords: ["drift", "operations"],
      },
    ],
  },
];
