// I tornei del tennis: categoria (ATP, WTA) e paese, per la targa. Chi non e' in elenco ha la targa con il solo nome.
const T = `Australian Open|SLAM|SLAM|AUS;Roland Garros|SLAM|SLAM|FRA;French Open|SLAM|SLAM|FRA;Wimbledon|SLAM|SLAM|GBR;US Open|SLAM|SLAM|USA
United Cup|CUP|CUP|;Davis Cup|CUP||;Coppa Davis|CUP||;BJK Cup||CUP|;Billie Jean King Cup||CUP|;Laver Cup|CUP||;ATP Finals|FIN||ITA;WTA Finals||FIN|KSA;Next Gen ATP Finals|U21||
Indian Wells|1000|1000|USA;Miami|1000|1000|USA;Monte Carlo|1000||MON;Madrid|1000|1000|ESP;Rome|1000|1000|ITA;Canada|1000|1000|CAN;Montreal|1000|1000|CAN;Toronto|1000|1000|CAN;Cincinnati|1000|1000|USA;Shanghai|1000||CHN;Paris|1000||FRA;Wuhan||1000|CHN;Beijing|500|1000|CHN;Doha|500|1000|QAT;Dubai|500|1000|UAE
Brisbane|250|500|AUS;Hong Kong|250|250|HKG;Adelaide|250|500|AUS;Auckland|250|250|NZL;Hobart||250|AUS;Montpellier|250||FRA;Dallas|500||USA;Rotterdam|500||NED;Marseille|250||FRA;Delray Beach|250||USA;Buenos Aires|250||ARG;Rio de Janeiro|500||BRA;Acapulco|500||MEX;Santiago|250||CHI
Houston|250||USA;Marrakech|250||MAR;Bucharest|250||ROU;Barcelona|500||ESP;Munich|500||GER;Hamburg|500|250|GER;Geneva|250||SUI;Stuttgart|250|500|GER;'s-Hertogenbosch|250|250|NED;Rosmalen|250|250|NED;Queen's Club|500|500|GBR;London|500|500|GBR;Halle|500||GER;Mallorca|250||ESP;Eastbourne|250|250|GBR
Los Cabos|250||MEX;Gstaad|250||SUI;Bastad|250||SWE;Umag|250||CRO;Kitzbuhel|250||AUT;Estoril|250||POR;Washington|500|500|USA;Winston-Salem|250||USA;Chengdu|250||CHN;Hangzhou|250||CHN;Tokyo|500|500|JPN;Stockholm|250||SWE;Brussels|250||BEL;Almaty|250||KAZ;Basel|500||SUI;Vienna|500||AUT;Metz|250||FRA;Athens|250|250|GRE
Linz||500|AUT;Singapore||500|SGP;Abu Dhabi||500|UAE;Cluj-Napoca||250|ROU;Austin||250|USA;Merida||500|MEX;Bogota||250|COL;Charleston||500|USA;Rouen||250|FRA;Strasbourg||500|FRA;Rabat||250|MAR;Berlin||500|GER;Nottingham||250|GBR;Bad Homburg||500|GER;Iasi||250|ROU;Prague||250|CZE;Cleveland||500|USA;Monterrey||500|MEX;Memphis||250|USA
Guadalajara||500|MEX;Sao Paulo||250|BRA;Seoul||250|KOR;Ningbo||500|CHN;Osaka||250|JPN;Guangzhou||250|CHN;Chennai||250|IND;Jiujiang||250|CHN;Ostrava||250|CZE`;
const nudo = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const PER = new Map(T.split(/[;\n]/).map((r) => r.split("|")).map(([n, atp, wta, paese]) => [nudo(n), { ATP: atp, WTA: wta, paese }]));
const LOGHI = { "united cup": "united-cup" };

// «ATP Brisbane» -> {nome: "Brisbane", cat: "250", paese: "AUS", logo: null}
export function torneoDi(testo, tour) {
  const minore = /Challenger/i.test(testo), nome = (/ Finals/.test(testo) ? String(testo) : String(testo).replace(/^(ATP|WTA) /, "")).replace(/ (Women|Men|Masters|Challenger)$/i, "").replace(/ \d+$/, "");
  const k = [...PER.keys()].find((x) => nudo(nome) === x || (/ cup$/.test(x) && nudo(nome).startsWith(x))), x = PER.get(k);
  return { nome: /^davis cup/.test(k ?? "") ? "Coppa Davis" : /^(bjk|billie)/.test(k ?? "") ? "BJK Cup" : nome, cat: minore ? "CH" : x?.[tour] || "", paese: minore ? "" : x?.paese || "", logo: LOGHI[k] ? `loghi/tornei/${LOGHI[k]}.png` : null };
}
