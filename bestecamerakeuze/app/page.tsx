import { redirect } from "next/navigation";
import AppShell from "@/components/AppShell";
import CampaignDashboard from "@/components/CampaignDashboard";
import CampagneBeheer from "@/components/beheer/CampagneBeheer";
import AccountPaneel from "@/components/kanalen/AccountPaneel";
import GoogleAdsPaneel from "@/components/kanalen/GoogleAdsPaneel";
import LeadsPaneel from "@/components/leads/LeadsPaneel";
import LeadsSyntecPaneel from "@/components/leadsSyntec/LeadsSyntecPaneel";
import Koppeltabel from "@/components/kanalen/Koppeltabel";
import OrganischPaneel from "@/components/kanalen/OrganischPaneel";
import SelligentPaneel from "@/components/selligent/SelligentPaneel";
import SelligentMailPaneel from "@/components/selligentMail/SelligentMailPaneel";
import SocialAdsPaneel from "@/components/kanalen/SocialAdsPaneel";
import WebsitePaneel from "@/components/kanalen/WebsitePaneel";
import ChatPaneel from "@/components/chat/ChatPaneel";
import ChangelogPaneel from "@/components/changelog/ChangelogPaneel";
import TaakVerdelingPaneel from "@/components/taakverdeling/TaakVerdelingPaneel";
import InstellingenPaneel from "@/components/instellingen/InstellingenPaneel";
import ActiviteitPaneel from "@/components/activiteit/ActiviteitPaneel";
import AnalyseStatus from "@/components/analyseStatus/AnalyseStatus";
import KennisEnActies from "@/components/kennisacties/KennisEnActies";
import ScorePaneel from "@/components/scores/ScorePaneel";
import KennisPaneel from "@/components/kennis/KennisPaneel";
import KpiOverzicht from "@/components/kpi/KpiOverzicht";
import Kpi2027Paneel from "@/components/kpi/Kpi2027Paneel";
import Kpi2027SyntecPaneel from "@/components/kpi/Kpi2027SyntecPaneel";
import Kpi2027SocialPaneel from "@/components/kpi/Kpi2027SocialPaneel";
import Kpi2027CrmPaneel from "@/components/kpi/Kpi2027CrmPaneel";
import BudgetBeheer from "@/components/monitoren/BudgetBeheer";
import Landingspagina from "@/components/monitoren/Landingspagina";
import KostenPaneel from "@/components/kosten/KostenPaneel";
import NietGeconfigureerd from "@/components/NietGeconfigureerd";
import PrikbordPaneel from "@/components/prikbord/PrikbordPaneel";
import CampagneTijdlijn from "@/components/tijdlijn/CampagneTijdlijn";
import MarketingAnalysePaneel from "@/components/marketingAnalyse/MarketingAnalysePaneel";
import CampagneAnalyse from "@/components/campagneAnalyse/CampagneAnalyse";
import CampagneTimeline from "@/components/campagneTimeline/CampagneTimeline";
import { getCampagnes } from "@/lib/sheet";
import { getGebruiker } from "@/lib/auth";
import { magBeperkteTabbladenZien, magTabbladZien } from "@/lib/beperkteTabbladen";
import { CampagneFilterProvider } from "@/lib/campagneFilterContext";
import { Ga4KoppelingProvider } from "@/lib/ga4KoppelingContext";
import { chatGereedheid, isSupabaseGeconfigureerd } from "@/lib/config";
import { isBeheerder } from "@/lib/gebruikersbeheer";
import { TeamDataProvider } from "@/lib/teamData";
import { isCampagneLive } from "@/lib/format";
import { haalProfiel } from "@/lib/profielen";
import { createClient } from "@/lib/supabase/server";

// De sheet kan buiten deze app om wijzigen, dus geen statische generatie: elke
// requestie haalt de actuele data op.
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  // Het hele dashboard zit achter de inlog. De middleware stuurt een bezoeker zonder
  // sessie al weg (`middleware.ts`), maar de pagina controleert het hier nog een keer
  // zelf: een gat in de matcher mag geen open dashboard opleveren. Deze controle staat
  // bewust vóór het ophalen van de sheet — voor wie niet ingelogd is, valt er niets op
  // te halen.
  //
  // getGebruiker() checkt zelf al of Supabase geconfigureerd is en geeft anders null
  // terug — losgekoppeld van chatGereedheid(), want de aantekeningen bij de campagnes
  // hebben alleen Supabase nodig, niet de dataverbinding of de Claude-sleutel.
  const gebruiker = await getGebruiker();
  if (!gebruiker) redirect("/login");

  const campagnes = await getCampagnes();
  const gereed = chatGereedheid();
  // Voorbij de redirect hierboven is er altijd een sessie. De panelen houden hun eigen
  // `ingelogd`-controle als derde slot (naast de middleware en de controle hier), en
  // elke API-route controleert daarnaast zijn eigen verzoek.
  const ingelogd = true;
  // Wie welk tabblad ziet (lib/beperkteTabbladen.ts). Een tabblad dat iemand niet ziet,
  // wordt voor hem ook niet gerenderd: dan staat het nergens in de pagina.
  const zie = (view: string) => magTabbladZien(view, gebruiker.email);

  const profiel = await haalProfiel(await createClient(), gebruiker.id).catch(() => null);

  const liveCount = campagnes.filter((c) => isCampagneLive(c)).length;

  return (
    <CampagneFilterProvider campagnes={campagnes}>
      {/* De GA-koppelingen per campagne, gedeeld door de campagnetabel en Campagnebeheer
          → Google Analytics — zie lib/ga4KoppelingContext.tsx. */}
      <Ga4KoppelingProvider ingelogd={ingelogd}>
      {/* Eén ophaalactie voor alles wat het team zelf vastlegt, gedeeld door de
          tabbladen Scores en Kennis en acties (en door de weekwinnaar-pop-up in
          AppShell) — zie lib/teamData.tsx. */}
      <TeamDataProvider
        ingelogd={ingelogd}
        eigenId={gebruiker.id}
        eigenNaam={profiel?.naam ?? null}
        eigenAvatarUrl={profiel?.avatarUrl ?? null}
        magAllesVerwijderen={isBeheerder(gebruiker.email)}
      >
        <AppShell
        gebruikerEmail={gebruiker.email}
        profielNaam={profiel?.naam ?? null}
        profielAvatarUrl={profiel?.avatarUrl ?? null}
        liveCount={liveCount}
        ingelogd={ingelogd}
        scores={zie("scores") ? <ScorePaneel /> : null}
        kennisacties={zie("kennisacties") ? <KennisEnActies /> : null}
        campagnes={
          <CampaignDashboard notitiesBeschikbaar={isSupabaseGeconfigureerd()} ingelogd={ingelogd} />
        }
        tijdlijn={<CampagneTijdlijn />}
        campagnebeheer={<CampagneBeheer ingelogd={ingelogd} />}
        campagneAnalyse={<CampagneAnalyse ingelogd={ingelogd} />}
        marketingAnalyse={<MarketingAnalysePaneel ingelogd={ingelogd} />}
        campagneTimeline={<CampagneTimeline ingelogd={ingelogd} />}
        kpiOverzicht={zie("kpi-overzicht") ? <KpiOverzicht /> : null}
        kpi2027={<Kpi2027Paneel ingelogd={ingelogd} />}
        kpi2027Syntec={<Kpi2027SyntecPaneel ingelogd={ingelogd} />}
        kpi2027Social={<Kpi2027SocialPaneel ingelogd={ingelogd} />}
        kpi2027Crm={<Kpi2027CrmPaneel ingelogd={ingelogd} />}
        socialAds={<SocialAdsPaneel ingelogd={ingelogd} />}
        googleAds={<GoogleAdsPaneel ingelogd={ingelogd} />}
        organisch={<OrganischPaneel ingelogd={ingelogd} />}
        accountOntwikkeling={<AccountPaneel ingelogd={ingelogd} />}
        website={<WebsitePaneel ingelogd={ingelogd} />}
        leads={
          // Voor iedereen, inclusief de Kostenverdeling (handmatige kosten invullen en bewerken).
          <LeadsPaneel ingelogd={ingelogd} />
        }
        leadsSyntec={<LeadsSyntecPaneel ingelogd={ingelogd} />}
        selligent={<SelligentPaneel ingelogd={ingelogd} />}
        selligentMail={<SelligentMailPaneel ingelogd={ingelogd} />}
        koppeltabel={zie("koppeltabel") ? <Koppeltabel ingelogd={ingelogd} /> : null}
        budgetBeheer={zie("budget-beheer") ? <BudgetBeheer ingelogd={ingelogd} /> : null}
        landingspagina={
          // Alleen voor de eigenaar; de API-route controleert analyseren ook zelf.
          zie("landingspagina") ? <Landingspagina ingelogd={ingelogd} /> : null
        }
        prikbord={
          gereed.gereed ? (
            <PrikbordPaneel ingelogd={ingelogd} />
          ) : (
            <NietGeconfigureerd ontbreekt={gereed.ontbreekt} />
          )
        }
        chat={
          gereed.gereed ? (
            <ChatPaneel ingelogd={ingelogd} />
          ) : (
            <NietGeconfigureerd ontbreekt={gereed.ontbreekt} />
          )
        }
        kennis={
          gereed.gereed ? (
            <KennisPaneel ingelogd={ingelogd} />
          ) : (
            <NietGeconfigureerd ontbreekt={gereed.ontbreekt} />
          )
        }
        kosten={
          !zie("kosten") ? null : gereed.gereed ? (
            <KostenPaneel ingelogd={ingelogd} />
          ) : (
            <NietGeconfigureerd ontbreekt={gereed.ontbreekt} />
          )
        }
        instellingen={zie("instellingen") ? <InstellingenPaneel ingelogd={ingelogd} email={gebruiker.email} /> : null}
        changelog={<ChangelogPaneel ingelogd={ingelogd} magBewerken={magBeperkteTabbladenZien(gebruiker.email)} />}
        activiteit={zie("activiteit") ? <ActiviteitPaneel /> : null}
        taakverdeling={<TaakVerdelingPaneel magBewerken />}
        analyseStatus={zie("analyse-status") ? <AnalyseStatus /> : null}
        />
      </TeamDataProvider>
      </Ga4KoppelingProvider>
    </CampagneFilterProvider>
  );
}
