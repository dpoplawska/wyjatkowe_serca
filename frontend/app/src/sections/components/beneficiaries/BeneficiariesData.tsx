import { BENEFICIARIES } from "../../../app/mediaUrls.ts";
const {
  ws1,
  ws2,
  ws3,
  ws4,
  ws5,
  ws6,
  ws7,
  ws8_1,
  ws8_2,
  ws8_3,
  ws9,
  ws10,
  ws11,
  ws12_1,
  ws12_2,
  ws12_3,
  ws13,
} = BENEFICIARIES;

export type Beneficiary = {
  id: string;
  name: string;
  disorder: string[];
  sectionsImageUrl: string[];
  moreInfoLink: string;
  transferTitle?: string;
  description: string;
  afterHeartTransplant?: boolean;
  angel?: boolean;
};

export const beneficiaries: Beneficiary[] = [
  {
    id: "danuta_grzyb",
    name: "Danuta Grzyb",
    disorder: ["Kardiomiopatia", "blok przedsionkowo-komorowy III*st"],
    sectionsImageUrl: [ws1],
    moreInfoLink: "/zbiorka/danuta_grzyb",
    transferTitle: "WS1 - Danuta Grzyb",
    afterHeartTransplant: true,
    description: `<p>
					Danusia urodziła się w 30 tygodniu ciąży, w lipcu 2020r, jako skrajny
					wcześniak. Przyszła na świat przez cesarskie cięcie i natychmiast
					przeszła operację wszczepienia stymulatora serca. Powiększona komora
					nie była powikłaniem po obciążeniu przez blok przedsionkowo-komorowy
					III*st, w późniejszym czasie dostaliśmy diagnozę - kardiomiopatia.
				</p>
				<p>
					Serce obciążone przez blok i kardiomiopatię, nie pozwoliło na
					prawidłowy rozwój Danusi. Po mimo zażywania leków, kontroli
					lekarskich, jej stan nie ulegał znaczącej poprawie. Mimo nadziei jaką
					dała operacja wymiany układu stymulującego (tzw. rozrusznika), szybko
					okazało się, że była to złudna nadzieja. Pół roku po operacji, stan
					córki pogorszył się na tyle że nie opuściła już po kontroli szpitalnej
					izolatki. Pozostałyśmy w szpitalu siedem miesięcy, oczekując na pilnej
					liście do transplantacji serca. Po udanej transplantacji serca w
					wakacje 2023r, rozwój Danusi bardzo przyśpieszył.
				</p>
				<p>
					Pozostaje nadal pod kontrolą specjalistów, starając się zminimalizować
					skutki immunosupresji, powikłań po przeszczepowych i żyć jak najlepiej
					zdobywając czas do następnej transplantacji.
				</p>`,
  },
  {
    id: "franciszek_grzyb",
    name: "Franciszek Grzyb",
    disorder: ["blok przedsionkowo-komorowy III*st"],
    sectionsImageUrl: [ws2],
    moreInfoLink: "/zbiorka/franciszek_grzyb",
    transferTitle: "WS2 - Franciszek Grzyb",
    description: `<p>
					Franciszek urodził się z wrodzonym blokiem przedsionkowo-komorowym
					III*st., jest po dwóch operacjach serca. Ostatnie kontrole
					kardiologiczne wskazały na powolne rozładowanie baterii i kolejną
					operację kardiologiczną w najbliższych miesiącach.
				</p>
				<p>
					Wysiłkiem rehabilitantów i specjalistów Franio dorównuje rozwojem
					rówieśnikom. Mimo ograniczeń jakie ma przez wszczepiony stymulator w
					powłoki brzuszne, jest radosnym i pogodnym dzieckiem.
				</p>`,
  },
  {
    id: "cyprian_zawadzki",
    name: "Cyprian Zawadzki",
    disorder: [
      "Dwuujściowa prawa komora typu tetralogia Fallota (Dorv typ ToF)",
    ],
    sectionsImageUrl: [ws3],
    moreInfoLink: "/zbiorka/cyprian_zawadzki",
    transferTitle: "WS3 - Cyprian Zawadzki",
    description: `<p>
					1.08.2022 roku w Dziecięcym Szpitalu Klinicznym im. Józefa Polikarpa
					Brudzińskiego w Warszawie (UCK WUM) przyszedł na świat nasz drugi
					synek Cyprian z wyjątkowym serduszkiem. Po porodzie spędził 3 doby na
					oddziale Intensywnej Terapii Noworodka (OIOM), następnie kolejnych 9
					dni spędził na oddziale Patologii Noworodka. Był to trudny czas dla
					nas jako rodziców, ale wiedzieliśmy, że lekarze robią wszystko co w
					ich mocy, aby nasz synek był bezpieczny. Po 12 dniach spędzonych w
					szpitalu i dobraniu odpowiednich dawek leków nasz synek wrócił z nami
					do domu, żeby poznać starszego brata.
				</p>
				<p>
					Niestety diagnoza wady serca w okresie prenatalnym może różnić się po
					porodzie i tak właśnie się stało. Ze względu na dekstropozycje aorty
					większą niż 50%, zwężanie drogi odpływu z prawej komory, przerost
					prawej komory serca oraz ubytek międzykomorowy, wada serduszka
					Cypriana zakwalifikowana została jako dwuujściowa prawa komora typu
					Tetralogia Fallota. Wszystkie wyniki oraz plan leczenia
					konsultowaliśmy z lekarzami z zagranicy.
				</p>

				<p>
					We wrześniu odbyliśmy tygodniową kontrolę na oddziale kardiologicznym.
					Wyniki wykonanych badań skomplikowały plan dotyczący operacji ze
					względu na położenie naczyń wieńcowych krzyżujących się w miejscu
					planowanego poszerzenia drogi odpływu. Cyprian został zakwalifikowany
					do operacji w terminie 8.12.2022r.
				</p>
				<p>
					Ze względu na siniczną wadę serca naszego synka, oczekiwanie w domu na
					oprację odbywało się pod stałym monitoringiem parametrów życiowych. Ze
					względu na pojawiające się ataki anoksemiczne (desaturacja oraz
					sinienie) 27.10.2022 r. trafiliśmy do szpitala WUM.
				</p>

				<p>
					Podczas pobytu w szpitalu ataki nasilały się, konieczna była
					tlenoterapia oraz podanie morfiny. W związku z pogarszającym się
					stanem zapadła decyzja o szybkiej operacji. I tak w dniu 3.11.2022 r.
					nasz synek został oddany w ręce najlepszych kardiochirurgów. Podczas
					zabiegu na otwartym sercu w krążeniu pozaustrojowym, podjęto się
					korekcji wady serca. Po 8,5 godzinach oczekiwania pod salą operacyjną
					usłyszeliśmy, że „korekcja była wymagająca ale się udała”. Szczęście
					ogromne, ale to nie koniec naszej historii. Okres pooperacyjny i widok
					naszego 3 miesięcznego bezbronnego dziecka, podłączonego pod aparaturę
					będzie nam towarzyszył całe życie. Strach czy sobie poradzi i wróci do
					nas był przerażający, bo już w pierwszej dobie pojawiła się u Cypriana
					tachykardia. Nasz wojownik dzielnie walczył i 16 listopada wróciliśmy
					do domu. Nasze serduszko wymaga przyjmowania na stałe leków, ze
					względu na tachykardię oraz niedomykalność zastawki płucnej II/III
					stopnia musi pozostać również pod stałą opieką oddziału kardiologii. W
					związku z pobytami w szpitalu i okresem pooperacyjnym, gdzie m.in. nie
					mógł przez 6 tygodni od operacji leżeć na brzuszku tylko w określonych
					pozycjach na plecach (aby nie uszkodzić wkłucia centralnego w szyi),
					spowodowało pojawienie się asymetrii ułożeniowej oraz napięć
					mięśniowych Cyprian wymaga również kompleksowej rehabilitacji.
				</p>

				<p>
					Nasze rodzicielstwo jest inne niż dotychczas, ciągła obawa i strach o
					serduszko i życie naszego synka będzie towarzyszyła nam zawsze.
					Obecnie nikt nie jest w stanie przewidzieć, czy kolejna interwencja
					kardiochirurgiczna będzie konieczna. Jesteśmy szczęśliwi, że mamy tak
					dzielnego synka, cieszymy się każdym dniem i wspólnie spędzonymi
					chwilami, bo nigdy nie wiemy co przyniesie jutro.
				</p>`,
  },
  {
    id: "mikolaj_wegierski",
    name: "Mikołaj Węgierski",
    disorder: ["Kardiomiopatia"],
    sectionsImageUrl: [ws4],
    moreInfoLink: "/zbiorka/mikolaj_wegierski",
    transferTitle: "WS4 - Mikołaj Węgierski",
    afterHeartTransplant: true,
    description: `<p>
					Mikuś to pełen życia, uśmiechnięty 2-letni chłopiec, który każdego
					dnia pokazuje, jak ogromną ma wolę walki. Za sobą ma już więcej niż
					niejeden dorosły - spędził w szpitalu ponad 519 dni.
				</p>
				<p>
					Do szpitala trafił w wieku zaledwie 8 miesięcy z rozpoznaniem
					kardiomiopatii rozstrzeniowej - poważnej choroby serca. Po
					nieskutecznych interwencjach kardiochirurgicznych okazało się, że
					jedyną szansą na życie dla Mikołaja był przeszczep serca. Jednak jego
					serduszko było za słabe, dlatego lekarze wszczepili mu sztuczną komorę
					Berlin Heart, która pomagała mu żyć aż przez 10 miesięcy.
				</p>
				<p>
					W końcu stał się cud - Mikuś otrzymał największy dar - dar życia, nowe
					serce. Dziś jest już w domu i z radością czerpie z życia pełnymi
					garściami. Zaraża swoim uśmiechem, optymizmem i pokazuje nam
					wszystkim, jak wielką na siłę. Jednak to dopiero początek kolejnej,
					trudnej drogi. Po przeszczepie Mikuś wymaga: intensywnej rehabilitacji
					oraz regularnej opieki wielu specjalistów.
				</p>

				<p>
					To niezbędne, aby mógł odzyskać pełną sprawność, nauczyć się biegać i
					wreszcie dogonić swoich rówieśników. Niestety, koszty związane z
					leczeniem i rehabilitacją są ogromne.
				</p>
				<p>
					Dlatego jeśli chcecie pomóc i wesprzeć Mikusia w walce o powrót do
					sprawności. Każda, nawet najmniejsza wpłata, to krok bliżej do tego,
					aby mógł cieszyć się dzieciństwem takim, na jakie zasługuje.
				</p>
				<p>Z całego serca dziękujemy za każdą pomoc!</p>
				<p>Rodzice</p>`,
  },
  {
    id: "cecylia_suchocka",
    name: "Cecylia Suchocka",
    disorder: ["Kardiomiopatia"],
    sectionsImageUrl: [ws5],
    moreInfoLink: "/zbiorka/cecylia_suchocka",
    transferTitle: "WS5 - Cecylia Suchocka",
    afterHeartTransplant: true,
    description: `<p>
					Kiedy Cecylka miała zaledwie 7 miesięcy, wydarzyło się coś, co na
					zawsze odmieniło nasze życie - jej maleńkie serduszko nagle się
					zatrzymało… Lekarze zdiagnozowali u niej ciężką kardiomiopatię
					rozstrzeniową. Nasza córeczka była reanimowana przez 45 minut
          dzielnie walczyła o każdy oddech. Jej jedynym ratunkiem był przeszczep
					serca, który przeszła w wieku 8 miesięcy. Dzięki temu dostała nową
					szansę na życie. Od tego dnia wiemy, że mamy w domu prawdziwą
					bohaterkę. Nasza córeczka już zawsze będzie musiała przyjmować leki, i
					być pod opieką specjalistów.
				</p>
				<p>
					Cecylka w swoim krótkim życiu przeszła więcej niż niejeden dorosły,
					ale dziś z każdym dniem rozwija się, rośnie i cieszy nowym serduszkiem
					oraz beztroskimi chwilami dzieciństwa.
				</p>`,
  },
  {
    id: "hubert_szymborski",
    name: "Hubert Szymborski",
    disorder: ["Lymphomatoid granulomatosis"],
    sectionsImageUrl: [ws6],
    moreInfoLink: "/zbiorka/hubert_szymborski",
    transferTitle: "WS6 - Hubert Szymborski",
    description: `<p>
                    Hubert to 17-letni chłopak, który chciał zostać strażakiem - pomagać ludziom, ratować życie, być bohaterem.
                    Marzył o podróżach i odkrywaniu nowych miejsc. Niestety ostatnio jego świat nagle się zatrzymał.
                    Podejrzewa się u niego bardzo rzadką chorobę nowotworową - Lymphomatoid granulomatosis.
                </p>
                <p>
                    To podstępna jednostka chorobowa, która sprawia, że w ciele odkładają się nietypowe
                    komórki limfoidalne, atakując w szczególności układ nerwowy, płuca oraz nerki.
                    Aby potwierdzić diagnozę i rozpocząć skuteczne leczenie celowane,
                    Hubert musi przejść skomplikowane badania oraz konsultacje u specjalistów za granicą.
                </p>
                <p>
                    Mimo ogromnych trudności Hubert pozostaje niesamowicie dzielny.
                    Każdego dnia walczy o siebie, o swoje marzenia i przyszłość.
                    Wspierają go bliscy, którzy nie tracą nadziei i dodają mu sił.
                    On sam, choć doskonale wie, że przed nim długa i wyboista droga,
                    patrzy w przyszłość z niezwykłą wiarą i nadzieją - że jeszcze wróci do planów, które tak kocha.
                </p>
                <p>
                    Teraz potrzebujemy Waszej pomocy, by mógł on dostać szansę na leczenie.
                    Każda darowizna to krok bliżej do odzyskania zdrowia, siły i przyszłości pełnej marzeń.
                </p>`,
  },
  {
    id: "nikodem_kochel",
    name: "Nikodem Kochel",
    disorder: ["Zespół Fallota"],
    sectionsImageUrl: [ws7],
    moreInfoLink: "/zbiorka/nikodem_kochel",
    transferTitle: "WS7 - Nikodem Kochel",
    description: `<p>Nasz mały wojownik - Nikoś</p>
				<p>
					O wadzie serduszka naszego synka dowiedzieliśmy się już w 20. tygodniu
					ciąży. Lekarz wtedy wypowiedział słowa, które na zawsze zmieniły nasze
					życie: <b>zespół Fallota</b>. Od tamtej chwili wiedzieliśmy, że czeka
					nas trudna droga.
				</p>
				<p>
					21 sierpnia 2024 roku na świat przyszedł Nikoś - chłopczyk o ogromnej
					sile w maleńkim ciele. Urodził się z kilkoma wadami serca: brakiem
					przegrody między komorami, zwężeniem pnia i gałęzi płucnych, tzw.
					„aortą jeźdźcem” oraz przerostem prawej komory. Początek jego życia to
					intensywna walka - pierwsze dwa tygodnie spędził w szpitalu, gdzie
					dzielnie znosił wszystkie badania i procedury.
				</p>

				<p>
					4 lutego 2025 roku odbyła się wyczekiwana operacja serduszka. Trwała
					aż siedem godzin! To był moment ogromnego stresu, ale i nadziei.
					Niestety, pojawiły się też nowe wyzwania - wykryto dodatkową wadę
					serca, podejrzenie problemów z nerkami, a po operacji Nikoś przeszedł
					sepsę i ciężkie zapalenie płuc. Szpital opuściliśmy dopiero po trzech
					tygodniach…
				</p>
				<p>
					Dziś Nikoś wciąż potrzebuje stałej opieki kardiologów, regularnej
					rehabilitacji i leków. Zmaga się z problemami po długiej intubacji, a
					w przyszłości być może czeka go jeszcze jedna operacja. Mimo to nasz
					synek każdego dnia pokazuje nam, czym jest siła i odwaga – uśmiecha
					się, walczy i uczy nas, że nadzieja nigdy nie gaśnie.
				</p>
				<p>
					Chcemy dać Nikośkowi jak najlepszą opiekę i szansę na zdrowie, ale
					koszty leczenia i rehabilitacji są ogromne. Dlatego zwracamy się do
					Was z prośbą o wsparcie. Każda złotówka, każdy gest, to cegiełka w
					budowaniu przyszłości naszego synka.
				</p>
				<p>
					Z całego serca dziękujemy za pomoc i za to, że jesteście z nami w tej
					drodze!
				</p>
				<p>Mama i Tata Nikosia</p>`,
  },
  {
    id: "agnieszka_ptaszek",
    name: "Agnieszka Ptaszek",
    disorder: ["TGA", "Dorv", "oczekuje na transplantację serca i płuc"],
    sectionsImageUrl: [ws8_1, ws8_2, ws8_3],
    moreInfoLink: "/zbiorka/agnieszka_ptaszek",
    transferTitle: "WS8 - Agnieszka Ptaszek",
    description: `
		<p>💖 Agnieszka - nasza mała wojowniczka po 9 operacjach serca! Teraz czeka na przeszczep serca i płuc 💔</p>
				<p>
					Kiedy dowiedzieliśmy się, że nasza córeczka urodzi się z ciężką wadą serca, świat nam się zawalił.
Jeszcze w ciąży usłyszeliśmy słowa, których żaden rodzic nie chce nigdy usłyszeć: „Państwa dziecko ma zwężenie łuku aorty i duży ubytek międzykomorowy”.
Wiedzieliśmy, że tuż po urodzeniu nasza córeczka będzie musiała walczyć o życie.
				</p>
				<p>
					Agnieszka przyszła na świat 1 sierpnia 2022 roku w Centrum Zdrowia Matki Polki w Łodzi.
Nie mogłam jej przytulić. Nie mogłam jej nawet pocałować. Zabrano ją od razu na intensywną terapię.
Mogłam tylko patrzeć - i modlić się, żeby przeżyła.
W 12. dobie życia przeszła pierwszą operację na otwartym sercu.
Jej stan był krytyczny. Przez ponad miesiąc lekarze walczyli o jej życie.
Później przyszły kolejne dramaty: niedodma lewego płuca, porażenie przepony, obustronne porażenie nerwów krtani…
Agnieszka straciła głos - nie mogła nawet zapłakać.
				</p>

				<p>
					W kolejnych miesiącach przeszła kolejne operacje, trwające po wiele godzin, a w 2023 roku lekarze odkryli u niej niewykrytą wcześniej wadę - TGA (przełożenie wielkich pni tętniczych).
Znowu walka o życie.
Po jednej z operacji konieczna była reanimacja i wszczepienie rozrusznika serca, który do dziś pomaga jej małemu serduszku bić…
W 2024 roku Agnieszka znów trafiła na stół operacyjny. Zabieg trwał ponad 12 godzin.
				</p>
				<p>
					Po nim - niewydolność wielonarządowa, kolejne reanimacje, powikłania neurologiczne.
Przez jakiś czas nasza córeczka nie widziała, nie słyszała, nie reagowała.
Lekarze mówili, że możemy ją stracić…
Ale Agnieszka wróciła do nas cudem - do życia, do uśmiechu, do miłości. ❤️
</p>
<p>
Dziś Agnieszka ma 3 latka. Za sobą ma już 9 operacji na otwartym sercu.
Pomimo ogromnych starań lekarzy, jej serduszko wciąż nie jest w stanie pracować samodzielnie.
Jedyną szansą na życie jest przeszczep serca i płuc.
				</p>
				<p>
					Codzienność Agnieszki to nieustanna walka: leki, rehabilitacje, badania, kontrole, pobyty w szpitalach.
To wszystko wiąże się z ogromnymi kosztami, które znacznie przekraczają nasze możliwości.
				</p>
				<p>
					Agnieszka ma starszą siostrę, którą kocha ponad wszystko. Marzy o tym, żeby pójść z nią do przedszkola, biegać, śmiać się, przytulać nas każdego dnia…
Marzy o normalnym dzieciństwie i o życiu.
				</p>
				<p>Prosimy Was z całego serca – pomóżcie naszej córeczce!
Każda złotówka, każde udostępnienie, każda modlitwa to dla nas nadzieja.
Nie potrafimy sobie wyobrazić świata bez jej uśmiechu.</p>
<p>❤️ Dziękujemy, że jesteście z nami w tej walce.
Rodzice Agnieszki ❤️
</p>`,
  },
  {
    id: "alicja_wilk",
    name: "Alicja Wilk",
    disorder: [
      "Dekstrokardia",
      "Hipoplazja prawego płuca",
      "Wcześniacza retinopatia",
      "Atrezja przełyku z przetoką tchawiczo-przełykową",
    ],
    sectionsImageUrl: [ws9],
    moreInfoLink: "/zbiorka/alicja_wilk",
    transferTitle: "WS9 - Alicja Wilk",
    description: `
		<p><b>Alicja przyszła na świat w 30. tygodniu trojaczej ciąży jako skrajny wcześniak. Już w trakcie ciąży wiedzieliśmy, że będzie zmagała się z wieloma poważnymi wadami. Urodziła się przez cięcie cesarskie, ważąc zaledwie 990 gramów – od pierwszych dni musiała walczyć o swoje kruche życie! </b> </p>
<p>
W drugiej dobie życia córeczka przeszła pilną operację <b>z powodu atrezji przełyku z przetoką tchawiczo-przełykową</b>. Podczas zabiegu założono jej PEG-a, aby podawać pokarm bezpośrednio do żołądka. U Alicji stwierdzono również dekstrokardię, hipoplazję prawego płuca oraz wcześniaczą retinopatię. </p>
<p>
Po trzech miesiącach przeprowadzono operację złączenia przewodu pokarmowego. Po zabiegu  stan Alicji był bardzo ciężki. <b>Wykryto wiotkość dróg oddechowych, co wymagało założenia tracheostomii i rozpoczęcia wentylacji mechanicznej przy użyciu respiratora</b>. Swoje pierwsze 14 miesięcy życia córeczka spędziła w szpitalu na Oddziale Intensywnej Terapii. W tym czasie przeszła liczne poszerzania przełyku oraz próby karmienia doustnego.</p>
<p>
W czerwcu przłeszła kolejną poważną operację usunięcia ziarniny, która całkowicie blokowała jej oddech. Dopiero po tym zabiegu jej stan zaczął się stopniowo stabilizować. We wrześniu mogliśmy zabrać Alicję po raz pierwszy do domu. Dziś, dzięki intensywnej rehabilitacji, potrafi samodzielnie siadać i wciąż robi postępy. <b>Jej rozwój psychoruchowy pozostaje jednak opóźniony</b>, a ona nadal wymaga stałej opieki, regularnych wizyt u wielu specjalistów, leczenia, rehabilitacji oraz wsparcia specjalistycznego sprzętu.
</p>`,
  },
  {
    id: "basia_mroz",
    name: "Basia Mróz",
    disorder: ["Pamięci Wyjątkowego Aniołka"],
    sectionsImageUrl: [ws10],
    moreInfoLink: "/zbiorka/basia_mroz",
    angel: true,
    transferTitle: "",
    description: `
		<p>
	Na zawsze część naszej historii.
Na zawsze w naszych sercach.
</p>
<p>
Są pożegnania, na które nigdy nie można być gotowym. I są takie osoby, po których pozostaje cisza, której nic nie potrafi wypełnić.
</p>
<p>
Z ogromnym smutkiem… 💔 przyszło się nam pożegnać Basiu. Nasza Wyjątkowa Gwiazdeczko, byłaś dla nas promyczkiem nadziei i słońca w najbardziej pochmurne dni.  Byłaś kimś z kim połączyła nas szczególna więź. Kimś, o kogo się martwiliśmy, komu kibicowaliśmy i kogo po prostu bardzo pokochaliśmy.
</p>
<p>
Dziś trudno znaleźć słowa, które mogłyby unieść ten ból. Chcemy wierzyć, że miłość nie kończy się wraz z odejściem. Że zostaje we  wspomnieniach, w uśmiechu, który pamiętamy, w chwilach spędzonych razem i w śladzie, jaki drugi człowiek zostawia w naszym sercu.
</p>
<p>
Basiu, dziękujemy, że mogliśmy Cię poznać.
Dziękujemy, że pozwoliłaś być nam blisko. Dziękujemy Ci za każdy moment i za Twoją obecność, która była dla nas darem. Dziękujemy za każdy uśmiech, każdy całus, i za piękne słowo TU-KAN.
Zostaniesz z nami — na zawsze w naszych sercach . 🤍
</p>
<p>
Odeszłaś tam, gdzie nie ma już bólu,
a nam zostawiłaś cząstkę swojego światła.

Do zobaczenia, Basiu… 🕊️
</p>
<p>
Myślami i sercem jesteśmy z Rodziną Basi. 🤍
</p>
`,
  },
  {
    id: "kamil_dudek",
    name: "Kamil Dudek",
    disorder: ["Pamięci Wyjątkowego Aniołka"],
    sectionsImageUrl: [ws11],
    moreInfoLink: "/zbiorka/kamil_dudek",
    angel: true,
    transferTitle: "",
    description: `
		<p>
Są marzenia, których nie zdążyło się spełnić.
</p>
<p>
I są ludzie, którzy zostają z nami, choć nie możemy już iść obok nich.
</p>
<p>
Wyruszyliśmy na Kasprowy Wierch dla Niego — dla Kamila.
</p>
<p>
Każdy krok był wspomnieniem o Jego marzeniach, uśmiechu i życiu, które pozostawiło ślad w sercach tak wielu osób.
</p>
<p>
Nasz Skarbeczku, ten Kasprowy był dla Ciebie.
</p>
<p>
Nie ma słów, które mogłyby wypełnić pustkę, ale możemy pamiętać, mówić Twoje imię i nie pozwolić, by Twoja historia odeszła razem z Tobą.
</p>
<p>
Kochani Rodzice — myślami i całym sercem jesteśmy z Wami. Kamil pozostanie w naszych sercach i pamięci na zawsze.
</p>
<p>
Kamilku, zostawiłeś po sobie więcej, niż mogłeś wiedzieć.
</p>
<p>
Do zobaczenia tam, gdzie góry dotykają nieba. 🤍
</p>
`,
  },
  {
    id: "maja_jatczak",
    name: "Maja Jatczak",
    disorder: ["Oczekuje na transplantację serca"],
    sectionsImageUrl: [ws12_2, ws12_1, ws12_3],
    moreInfoLink: "/zbiorka/maja_jatczak",
    transferTitle: "WS12 - Maja Jatczak",
    description: `
		<p>We wrześniu 2019 roku Maja trafiła do Szpitala Pediatrycznego WUM. Diagnoza: piorunujące zapalenie mięśnia sercowego. Jej życie uratowało ECMO, czyli urządzenie, które przejmuje pracę serca i płuc. Szpital dopiero je otrzymał, a Maja była pierwszą pacjentką, którą do niego podłączono. Po dwóch miesiącach walki, w listopadzie, wróciła do domu.
		</p>

		<p>
Przez kolejne lata Maja była pod stałą kontrolą lekarzy. W 2024 roku jej stan się pogorszył. 19 czerwca prof. Grabowski z zespołem wszczepił jej stymulator serca. W lutym 2026 roku konsylium kardiologiczne zakwalifikowało Maję do wymiany stymulatora i elektrody, bo lewa komora serca kurczyła się coraz słabiej.
</p>
<p>
9 września Maja przyjechała do szpitala na jednodniową kontrolę. Do domu już nie wróciła. Badanie echo pokazało, że jej serce pracuje bardzo słabo. Tydzień później, 16 września, doszło do zatrzymania krążenia. Reanimacja trwała bardzo długo. Gdy udało się przywrócić pracę serca, Maję od razu przewieziono na blok operacyjny i ponownie podłączono do ECMO.
</p>
<p>
25 września Maja trafiła na pilną listę oczekujących na przeszczep serca. 1 października wszczepiono jej sztuczną komorę serca POLVAD, która ma utrzymać ją przy życiu do czasu przeszczepu. 4 listopada przeszła tracheotomię. Od miesiąca utrzymuje się u niej gorączka, dlatego w najbliższych dniach lekarze wymienią układ POLVAD.
</p>
<p>
Maja jest niezwykle dzielna, ale przed nią jeszcze długa droga. Już teraz potrzebuje sprzętu ortopedycznego, który w czasie pobytu w szpitalu nie jest refundowany. Zebrane środki wesprą dalsze leczenie: leki, sprzęt ortopedyczny i środki pielęgnacyjne, a także na rehabilitację, która pomoże jej wrócić do zdrowia.
</p>
<p><b>
Każda wpłata to wsparcie dla Mai. Dziękujemy, że jesteś z nami.
</b></p>
<p><b>
Kinga i Mateusz 
</b></p>
<p><b>
Rodzice
</b>
</p>`,
  },
  {
    id: "julian_krol",
    name: "Julian Król",
    disorder: [
      "Wrodzone wady rozwojowe przegród serca - Tetralogia Fallota - DORV z atrezją płucną",
      "Wrodzone zarośnięcie lub zwężenie jelita grubego",
      "Inne zmiany skórne - sinica",
    ],
    sectionsImageUrl: [ws13],
    moreInfoLink: "/zbiorka/julian_krol",
    transferTitle: "WS13 - Julian Król",
    description: `
		<p><b>Poznajcie Juliana – małego chłopca o wielkiej sile </b> </p>
<p>
Julian ma zaledwie 14 miesięcy, a za sobą już tak wiele doświadczeń, z którymi niejeden dorosły miałby trudność. Urodził się z zespołem VACTERL – rzadkim zespołem wad wrodzonych, który dotyka około 0,01% urodzonych dzieci.
</p>
<p>
Już podczas pierwszych badań prenatalnych dowiedzieliśmy się, że ma wadę serca. Kolejne badania przyniosły następną trudną wiadomość – u Juliana stwierdzono skrzywienie kręgosłupa. Niestety, dopiero po porodzie okazało się, że to nie koniec wyzwań. Usłyszeliśmy również, że ma atrezję dwunastnicy.
<p>
Zamiast pierwszych chwil spędzonych w ramionach mamy, bliskości i spokojnego poznawania świata, Julek musiał rozpocząć swoją walkę o życie w szpitalu. Pierwszy miesiąc spędził w inkubatorze, a kolejny wymagał dalszej hospitalizacji, zanim mógł bezpiecznie wrócić do domu.
</p>
<p>
Już w drugiej dobie życia przeszedł swoją pierwszą operację. Wydawało się, że powoli zbliżamy się do upragnionego powrotu do domu, jednak tuż przed wypisem lekarze wykryli kolejną przeszkodę. Na końcu języka Juliana znajdowała się torbiel, która utrudniała mu oddychanie i przyjmowanie pokarmów. Konieczny był kolejny zabieg.
</p>
<p>
Jednym z największych wyzwań zdrowotnych Julka jest wada serca – DORV z PA i VSD. Ma już za sobą stentowanie, kilkukrotne balonikowanie oraz operację zespolenia centralnego, jednak to nie koniec leczenia kardiologicznego. Przed nim jeszcze korekcja całkowita wady serca, a w przyszłości również wymiana zastawek.
</p>
<p>
Julian wymaga także 2 innych operacji dotyczących odtworzenia ciągłości przewodu pokarmowego. To następny ważny etap na jego drodze do lepszego zdrowia.
</p>
<p>
Jego codzienność wiąże się z licznymi konsultacjami specjalistycznymi, kontrolami, leczeniem oraz stałą rehabilitacją, która jest niezwykle ważna dla jego dalszego rozwoju.
</p>
<p>
Mimo wszystkich trudności, które spotkały go już na samym początku życia, Julek jest pogodnym, uśmiechniętym i radosnym chłopcem. Każdy jego uśmiech daje nam siłę, a każdy, nawet najmniejszy postęp, jest dla nas ogromnym powodem do dumy i szczęścia.
</p>
<p>
Przed Julianem jeszcze długa droga. Kolejne operacje, rehabilitacja, wizyty u specjalistów i wiele wyzwań, którym będzie musiał stawić czoła. Zrobimy wszystko, aby zapewnić mu jak najlepsze warunki do rozwoju, leczenia i szczęśliwego dzieciństwa.
</p>
<p>
Nie możemy cofnąć czasu i oszczędzić Julkowi trudnego początku, ale możemy wspólnie zrobić wiele, aby jego przyszłość była lepsza.
</p>
<p><b>
Dziękujemy, że jesteście z nami.
</b></p>
<p><b>
Dziękujemy, że pomagacie naszemu małemu wojownikowi walczyć o zdrowie i cieszyć się dzieciństwem. ❤️
</b></p>
`,
  },
];
