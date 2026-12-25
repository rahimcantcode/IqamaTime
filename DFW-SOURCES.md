# DFW prayer sources

Reviewed December 25, 2026. The catalog contains 14 prior integrations, 36 new integrations, 19 sources awaiting a reliable timetable, 13 directory leads and 14 records on hold. Research candidates can overlap. A listing does not establish affiliation, public access or current operation. A configured source still needs a successful refresh for the Dallas date. Nearby uses current schedules with verified coordinates.

GitHub Actions schedules prayer refreshes daily at 06:17 and 10:17 UTC and on Fridays at 15:37 UTC. Starts can be delayed. The events job runs on Mondays at 12:00 UTC. Run **Review public DFW timetables** manually for screenshots, mobile checks, a dry run and a public check.

Use `SCRAPE_DRY_RUN=1 npm run scrape` for a read-only refresh. Select one new adapter with `SCRAPE_ONLY=DFW30`. Verify the official schedule and address before activating a source. The numbers match [dfw.json](data/dfw.json).

The one-time in-app prompt is gated by `NEXT_PUBLIC_NEARBY_PROMPT=1` at build time. Keep it off until source and deployment checks pass. Dismissal is local per browser and profile. ZIP goes to Zippopotam.us. Device coordinates stay in the browser. Only selected IDs are saved, locally for guests or with signed-in preferences.

| ID | Masjid | City | Source | Status | Location match | Notes |
|---|---|---|---|---|---|---|
| 100 | Islamic Center of Rowlett | Rowlett | [icrmasjid.org](https://icrmasjid.org) | Existing | Yes | Use the dated Jumu'ah card. The Dec 25, 2026 khutbah was visually confirmed at 1:35 PM. The homepage can refuse automated requests. |
| 101 | EPIC Masjid | Plano | [epicmasjid.org](https://epicmasjid.org) | Existing | Yes |  |
| 102 | American Imams Academy | Sachse | [imamsacademy.org](https://imamsacademy.org) | Existing | Yes |  |
| 103 | SMS Masjid of Sachse | Sachse | [sachsemasjid.org](https://sachsemasjid.org) | Existing | Yes | Friday - Khutbah |
| 104 | Valley Ranch Islamic Center | Irving | [vric.org](https://vric.org/prayertimes) | Existing | Yes | Friday - Khutbah |
| 105 | Qalam Masjid | Carrollton | [qalamcampus.org](https://qalamcampus.org) | Existing | Yes |  |
| 106 | Islamic Association of Collin County | Plano | [planomasjid.org](https://planomasjid.org) | Existing | Yes |  |
| 107 | Masjid Yaseen | Garland | [masjidyaseen.org](https://masjidyaseen.org) | Existing | Yes |  |
| 108 | IANT | Richardson | [iant.com](https://iant.com) | Existing | Yes |  |
| 109 | Islamic Center of Irving | Irving | [www.irvingmasjid.org](https://www.irvingmasjid.org) | Existing | Yes | Friday - Khutbah |
| 110 | MAS Dallas | Richardson | [masdfw.org](https://masdfw.org) | Existing | Yes |  |
| 111 | Islamic Association of Allen | Allen | [allenmasjid.com](https://allenmasjid.com) | Existing | Yes | Friday - Khutbah |
| 112 | McKinney Islamic Association | McKinney | [mckinneymasjid.org](https://mckinneymasjid.org) | Existing | Yes |  |
| 113 | Islamic Center of Frisco | Frisco | [friscomasjid.org](https://friscomasjid.org/prayertimes) | Existing | Yes |  |
| 0 | Keller Islamic Center | Fort Worth | [kellerislamiccenter.org](https://kellerislamiccenter.org/salah-times/) [Link 2](https://kellerislamiccenter.org/about-us/) [Link 3](https://kellerislamiccenter.org/contact-us/) | Integrated | Yes | Friday - Salah |
| 1 | Islamic Center of Southlake | Southlake | [www.southlakemasjid.com](https://www.southlakemasjid.com/prayer-times) [Link 2](https://www.southlakemasjid.com/faq) | Integrated | Yes | Friday - Salah |
| 2 | Islamic Association of Tarrant County | Fort Worth | [us.mohid.co](https://us.mohid.co/tx/fortworth/iatc) | Integrated | Yes | Friday - Salah |
| 3 | Islamic Center of Euless | Euless | [us.mohid.co](https://us.mohid.co/tx/fortworth/eic) [Link 2](https://icoeuless.org/euless/Slide3) | Integrated | Yes | Friday - Salah |
| 4 | HEB Islamic Center | Euless | [us.mohid.co](https://us.mohid.co/tx/dallas/icebmasjid) [Link 2](https://www.hebmasjid.in/) [Link 3](https://masjidzone.com/hebic/mobile) | Pending | Pending | The MasjidZone table showed Asr after sunset. MOHID also had conflicting times. |
| 5 | Masjid Al-Hedayah | Fort Worth | [us.mohid.co](https://us.mohid.co/tx/fortworth/aha) [Link 2](https://alhedayahacademy.org/prayer-timings/) | Integrated | Yes | Friday - Salah |
| 6 | Masjid Al-Sahaabah | Watauga | [us.mohid.co](https://us.mohid.co/tx/fortworth/iaftsahaba) [Link 2](https://wataugamasjid.com/daily-schedule/) | Integrated | Yes | Friday - Salah |
| 7 | Bayt Al-Karim Islamic Center | Fort Worth | [us.mohid.co](https://us.mohid.co/tx/fortworth/iaftnoor) [Link 2](https://dncfw.org/about-us/) | Integrated | Yes | Friday - Salah |
| 8 | Dar El-Eman Islamic Center | Arlington | [dareleman.org](https://dareleman.org/) | Integrated | Yes | Friday - Service |
| 9 | Dar Elsalam Islamic Center | Arlington | [masjidbox.com](https://masjidbox.com/prayer-times/darelsalam) [Link 2](https://masjidbox.net/dar-elsalam) | Pending | Pending | Provider explicitly bars automated reads. Needs an authorized feed. |
| 10 | Unity Islamic Center (Mansfield Masjid) | Mansfield | [unityislamiccenter.org](https://unityislamiccenter.org/) [Link 2](https://cmzapp.com/masjids/details/unity-islamic-center-mansfield-masjid-642c79ccb291d4c6300aa8cd) | Integrated | Yes | Friday - Khutbah |
| 11 | Islamic Association of Mid-Cities (IAMC) | Colleyville | [iamcenter.org](https://iamcenter.org/) [Link 2](https://timing.athanplus.com/masjid/widgets/monthly?masjid_id=xdNvPndV&theme=1) | Integrated | Yes | Friday - Service |
| 12 | Mansfield Islamic Center | Arlington | [mansfieldmasjid.org](https://mansfieldmasjid.org/prayer-times) [Link 2](https://mansfieldmasjid.org/) | Integrated | Yes | Friday - Salah |
| 13 | Arlington Center Masjid (ISAT) | Arlington | [www.centermasjid.org](https://www.centermasjid.org/isat/ClockMain) [Link 2](https://cmzapp.com/masjids/details/arlington-central-mosque-islamic-society-of-arlington-isat-642c7905b291d4c6300aa4b5) | Pending | Pending | The clock showed Asr after Maghrib. |
| 14 | Dar El-Quran | Arlington | [darelquran.org](https://darelquran.org/prayer-times) [Link 2](https://darelquran.org/newmasjid) | Integrated | Yes | Friday - Service |
| 15 | Zia Ul-Quran Masjid | Arlington | [Website](https://www.ziaulquranmasjid.com/) | Integrated | Yes | First adhan. Expires January 10, 2027. |
| 16 | Masjid Albani (Xhamia Shqiptare DFW) | Bedford | [cmzapp.com](https://cmzapp.com/masjids/details/xhamia-shqiptare-dfw-masjid-albani-642c7945b291d4c6300aa619) | Pending | Pending | Calculated times only. |
| 17 | Dar Alhuda | Hurst | [www.daralhudamasjid.com](https://www.daralhudamasjid.com/) | Integrated | Yes | Friday - Salah |
| 18 | Islamic Center of Lake Worth | Fort Worth | [www.icolakeworth.org](https://www.icolakeworth.org/) | Integrated | Yes | Friday - Service |
| 19 | Al-Mu’min Mosque | Fort Worth | [Website](https://www.almuminmosque.org/prayertimes) | Integrated | Yes | Yearly chart. Verify new images before updating. |
| 20 | Islamic Unity Center | Fort Worth | [islamicunitycenter.com](https://islamicunitycenter.com/prayer-times) | Pending | Pending | Friday only. |
| 21 | Bayyinah Musallah | Euless | [prayersconnect.com](https://prayersconnect.com/mosques/84017037-bayyinah-mosque-euless-texas-united-states) | Hold | Pending | Verify identity, eligibility and access. |
| 22 | Masjid of Al Islam (Hassan) | Fort Worth | [muslimans.com](https://muslimans.com/mosque/masjid-of-al-islam-fort-worth) | Hold | Pending | Verify identity, eligibility and access. |
| 23 | North Fort Worth Islamic Center | Fort Worth | [www.nfwic.com](https://www.nfwic.com/) | Hold | Pending | Verify identity, eligibility and access. |
| 24 | Fatima Al-Zahra Mosque | Arlington | [fatimaalzahra.com](https://fatimaalzahra.com/) | Hold | Pending | Verify identity, eligibility and access. |
| 25 | Masjid Ar-Rahman (Islamic Association of Carrollton) | Carrollton | [www.masjidal-rahman.org](https://www.masjidal-rahman.org/) | Integrated | Yes | Friday - Salah |
| 26 | Islamic Association of Lewisville and Flower Mound | Flower Mound | [ialfm.org](https://ialfm.org/prayer-times/) [Link 2](https://ialfm.org/contact/) | Integrated | Yes | Friday - Salah |
| 27 | Madinah Masjid of Carrollton | Carrollton | [madinahmasjid.com](https://madinahmasjid.com/prayer-timings/) [Link 2](https://mohid.net/masajid/madinah/) | Integrated | Yes | Friday - Salah |
| 28 | Islamic Center of Coppell | Coppell | [Website](https://iccmasjid.org/) [Map](https://prayersconnect.com/mosques/35814-islamic-center-of-coppell-coppell-texas-united-states) | Integrated | Yes | Use the mosque's MasjidApps widget. Its old MOHID page has conflicting times and placeholder content. |
| 29 | Islamic Society of Denton | Denton | [www.dentonmasjid.com](https://www.dentonmasjid.com/) [Link 2](https://www.dentonmasjid.com/services/) | Pending | Pending | Denton widget returned Forbidden. |
| 30 | Islamic Association of The Colony | The Colony | [iatcus.org](https://iatcus.org/prayer-time) [Link 2](https://iatcus.org/) | Integrated | Yes | The dated widget says 1:45 PM on Dec 25. The homepage says 2:10 PM. Confirm with the masjid. |
| 31 | Islamic Center of Aubrey | Aubrey | [Website](https://www.aubreymasjid.org/prayer-services/jumuah-prayers/) [Map](https://prayersconnect.com/mosques/84091334-islamic-center-of-aubrey-aubrey-texas-united-states) | Integrated | Yes | Salah |
| 32 | Islamic Center of Prosper and Celina | Prosper | [icpcmasjid.org](https://icpcmasjid.org/) [Link 2](https://icpcmasjid.org/our-masajid-islamic-centers/) | Pending | Pending | Browser challenge. |
| 33 | Islamic Center of Quad Cities (ICQC) | Frisco | [www.icqcmasjid.org](https://www.icqcmasjid.org/) [Link 2](https://www.icqcmasjid.org/contact/) | Pending | Pending | Blocked or timed out. |
| 34 | Noori Masjid | Plano | [noorimasjid.net](https://noorimasjid.net/) | Pending | Pending | Request blocked. |
| 35 | ISRA Foundation | Plano | [www.israfoundation.com](https://www.israfoundation.com/) | Integrated | Yes | Friday - Khutbah |
| 36 | Masjid Salahadeen | Plano | [masjidsalahadeen.org](https://masjidsalahadeen.org/) [Link 2](https://masjidsalahadeen.org/contact-us/) | Pending | Pending | Current schedule unconfirmed. |
| 37 | Anna Islamic Center | Anna | [aicmasjid.org](https://aicmasjid.org/) | Pending | Pending | Iqamah explicitly unavailable. |
| 38 | Imaan Masjid | Melissa | [imaanmasjid.org](https://imaanmasjid.org/) | Integrated | Yes | Friday - Salah |
| 39 | Masjid-e-Sajideen | Frisco | [Website](https://www.masjidesajideen.org/) [Timetable](https://www.masjidesajideen.org/prayer-display.html) | Hold | Pending | Schedule reviewed. Affiliation unconfirmed. |
| 40 | Sufaraa Center, Prosper | Prosper | [sufaraacenter.org](https://sufaraacenter.org/) | Hold | Pending | Verify identity, eligibility and access. |
| 41 | Sufaraa Center, McKinney | McKinney | [sufaraacenter.org](https://sufaraacenter.org/) | Hold | Pending | Verify identity, eligibility and access. |
| 42 | Makkah Masjid | Garland | [Website](https://makkahmasjid.net/) [Map](https://prayersconnect.com/mosques/95149-makkah-masjid-garland-texas-united-states) | Integrated | Yes | Check the two times printed together on the website before traveling. The first is identified as khutbah. |
| 43 | Nour Al-Quran Society | Garland | [nouralquran.org](https://nouralquran.org/contact-us/) [Link 2](https://themasjidapp.org/nour-al-quran-center) | Pending | Pending | TLS certificate error. |
| 44 | Mesquite Musallah (Islamic Society of Mesquite) | Garland | [prayersconnect.com](https://prayersconnect.com/mosques/84012719-mesquite-musallah-islamic-society-of-mesquite-garland-texas-united-states) | Directory | Pending | Needs a primary source. |
| 45 | Mesquite Islamic Center | Mesquite | [micmasjid.com](https://micmasjid.com/) | Pending | Pending | Current month unconfirmed. |
| 46 | Islamic Association of Mesquite (Masjid Ar-Rahman) | Mesquite | [www.islamicassociationofmesquite.com](https://www.islamicassociationofmesquite.com/prayer) [Link 2](https://www.islamicassociationofmesquite.com/) | Pending | Pending | Friday text only. Daily widget returned 403. |
| 47 | Princeton Islamic Center | Princeton | [picmasjid.org](https://picmasjid.org/) [Link 2](https://picmasjid.org/marriage-services/) | Integrated | Yes | Friday - Service |
| 48 | Rowlett Musallah (Association for Guidance and Education) | Rowlett | [ageforall.org](https://ageforall.org/) [Link 2](https://icrmasjid.org/contact-us/) | Pending | Pending | Asr listed after winter sunset. |
| 49 | Islamic Center of Wylie | St. Paul / Wylie | [icwtx.org](https://icwtx.org/) [Link 2](https://icwtx.org/monthly-prayer-timings/) | Integrated | Yes | Friday salah from the homepage. The monthly fallback lists daily prayers only. |
| 50 | Masjid Faizan-e-Madinah | Wylie | [prayersconnect.com](https://prayersconnect.com/mosques/32499-masjid-faizan-e-madinah-plano-plano-texas-united-states) | Directory | Pending | Needs a primary source. |
| 51 | Islamic Center of Forney | Forney | [icfmasjid.org](https://icfmasjid.org/) [Link 2](https://icfmasjid.org/contact-us/) [Link 3](https://openbaab.com/masjid/fic) | Pending | Pending | Blocked or timed out. |
| 52 | Rockwall Masjid | Rockwall | [rockwallmasjid.org](https://rockwallmasjid.org/) [Link 2](https://rockwallmasjid.org/about-us/) | Hold | Pending | Verify identity, eligibility and access. |
| 53 | Bosniaks Islamic Center DFW | Wylie | [Schedule](https://www.bic-dfw.com/prayer-schedule) [Contact](https://www.bic-dfw.com/contact) [Affiliation](https://izbsa.com/dzemati/bosniak-islamic-center-dfw/) [Bylaws](https://www.icbmn.org/main/wp-content/uploads/2016/11/StatutICNABBYLAWSOFICNAB3.pdf#page=2) [Map](https://masjidsinusa.com/mosques-in/wylie-texas/bosniaks-islamic-center-dallas-fort-worth-bic/) | Integrated | Yes | Khutbah. Maghrib uses the 10-minute offset from the dated Wylie widget. The khutbah is explicitly labeled on the right. |
| 54 | Al-Hameed Musallah | Garland | [al-hameed.org](https://al-hameed.org/contact/) [Link 2](https://masjidyaseen.org/contact/) | Hold | Pending | Verify identity, eligibility and access. |
| 55 | Masjid Al-Islam | Dallas | [masjidalislam.org](https://masjidalislam.org/) [Link 2](https://masjidalislam.org/history) | Integrated | Yes | Beacon of Light, 2625 S Cesar Chavez Blvd, Dallas, TX |
| 56 | Barkaat-Ul-Quran Islamic Center | Irving | [www.barkaatulquran.org](https://www.barkaatulquran.org/) [Link 2](https://www.barkaatulquran.org/about/) [Link 3](https://www.barkaatulquran.org/contact-us/) | Pending | Pending | Browser challenge. |
| 57 | Las Colinas Islamic Center | Irving | [Website](https://lascolinasmasjid.org/) [Map](https://prayersconnect.com/en/mosques/84033672-las-colinas-islamic-center-irving-texas-united-states) | Integrated | Yes | Salah |
| 58 | Dallas Diyanet Mosque | Richardson | [tarfdallas.com](https://tarfdallas.com/) | Integrated | Yes | Friday - Salah |
| 59 | Al Ansar Society | Richardson | [Website](https://alansarsociety.org/new/) [Daily and Friday widget](https://timing.athanplus.com/masjid/widgets/embed?theme=2&masjid_id=OLnz5WLM&monthly=no) [Monthly](https://timing.athanplus.com/masjid/widgets/monthly?masjid_id=OLnz5WLM&theme=1) | Integrated | Yes | Three Friday services. Check the dated widget first. |
| 60 | Imam Abu Hanifa Masjid / Masjid Ahsan | Richardson | [prayersconnect.com](https://prayersconnect.com/mosques/84029984-imam-abu-hanifa-masjid-richardson-texas-united-states) [Link 2](https://openbaab.com/masjid/abu-hanifa-mosque) | Directory | Pending | Needs a primary source. |
| 61 | Masjid Rassull Center | Dallas | [masjidrassullcenter.com](https://masjidrassullcenter.com/salah.html) [Link 2](https://masjidrassullcenter.com/contact.php) | Pending | Pending | General prayer information. |
| 62 | Al Razzaq Islamic Centre | Dallas | [www.zabihah.com](https://www.zabihah.com/mosques/13873bf6-776a-11ef-95ae-6045bdeb9f57/al-razak-islamic-center-dallas-tx) | Directory | Pending | Needs a primary source. |
| 63 | Islamic Center of South Dallas | Dallas | [prayersconnect.com](https://prayersconnect.com/mosques/55487-islamic-center-of-south-dallas-dallas-texas) | Directory | Pending | Needs a primary source. |
| 64 | Masjid Al Quran | Dallas | [prayersconnect.com](https://prayersconnect.com/mosques/21581-masjid-al-quran-dallas-texas) | Directory | Pending | Needs a primary source. |
| 65 | Phoenix Islamic Masjid | Dallas | [prayersconnect.com](https://prayersconnect.com/mosques/98634-phoenix-islamic-masjid-dallas-texas) | Directory | Pending | Needs a primary source. |
| 66 | Pleasant Grove Islamic Center | Dallas | [www.zabihah.com](https://www.zabihah.com/mosques/134851dc-776a-11ef-95ae-6045bdeb9f57/pleasant-grove-islamic-center-dallas-tx) [Link 2](https://openbaab.com/masjid/pleasant-grove-islamic-center) | Directory | Pending | Needs a primary source. |
| 67 | Masjid Taqullah | Dallas | [www.zabihah.com](https://www.zabihah.com/mosques/13358151-776a-11ef-95ae-6045bdeb9f57/masjid-taqullah-dallas-tx) [Link 2](https://openbaab.com/masjid/masjid-taqullah) | Directory | Pending | Needs a primary source. |
| 68 | Nigerian Muslim Association of DFW | Irving | [www.zabihah.com](https://www.zabihah.com/mosques/137a8dc3-776a-11ef-95ae-6045bdeb9f57/nigerian-muslim-association-of-dfw-irving-tx) [Link 2](https://openbaab.com/masjid/nigerian-muslim-association-of-dfw) | Directory | Pending | Needs a primary source. |
| 69 | Maktab Foundation | Irving | [Timetable](https://www.maktabfoundation.org/) [Directory](https://prayersconnect.com/mosques/84050089-maktab-foundation-irving-texas-united-states) [Map](https://mosqueopedia.com/mosque/maktab-foundation-irving) | Integrated | Yes | Service. Maghrib is sunset plus 10 minutes. Require a dated schedule. |
| 70 | Texas King Musalla | Irving | [prayersconnect.com](https://prayersconnect.com/mosques/94312-mosque-inside-texas-king-restaurant-meat-irving-texas) | Hold | Pending | Verify identity, eligibility and access. |
| 71 | Al Noor Islamic Center (Annoor Center) | Irving | [www.zabihah.com](https://www.zabihah.com/mosques/1391f3af-776a-11ef-95ae-6045bdeb9f57/al-noor-islamic-center-irving-tx) | Hold | Pending | Verify identity, eligibility and access. |
| 72 | ICNA Center | Richardson | [prayersconnect.com](https://prayersconnect.com/mosques/84049646-icna-center-richardson-texas-united-states) | Hold | Pending | Verify identity, eligibility and access. |
| 73 | Rahmania Center | Richardson | [rahmaniacenter.com](https://rahmaniacenter.com/prayertimes/) | Hold | Pending | Verify identity, eligibility and access. |
| 74 | Grand Prairie Masjid (Unity Center) | Grand Prairie | [www.grandprairiemasjid.org](https://www.grandprairiemasjid.org/prayer-times) [Link 2](https://www.grandprairiemasjid.org/) | Integrated | Yes | Friday - Service |
| 75 | Faruq Islamic Center | Grand Prairie | [prayersconnect.com](https://prayersconnect.com/mosques/55663-masjid-faruq-islamic-center-grand-prairie-texas) | Directory | Pending | Needs a primary source. |
| 76 | Duncanville Islamic Center | Duncanville | [www.mydicenter.org](https://www.mydicenter.org/prayer-timings/) [Link 2](https://www.mydicenter.org/sunday-school/) | Pending | Pending | Browser challenge. |
| 77 | DeSoto House of Peace | DeSoto | [salamdesoto.madinasites.com](https://salamdesoto.madinasites.com/home/) [Link 2](https://salamdesoto.madinasites.com/contact-us/) | Integrated | Yes | Friday - Khutbah |
| 78 | Islamic Association of DeSoto | DeSoto | [www.zabihah.com](https://www.zabihah.com/mosques/137f343d-776a-11ef-95ae-6045bdeb9f57/islamic-association-of-desoto-desoto-tx) | Directory | Pending | Needs a primary source. |
| 79 | Dar Al-Arqam Masjid | Glenn Heights | [prayersconnect.com](https://prayersconnect.com/mosques/84065368-dar-al-arqam-masjid-glenn-heights-texas-united-states) | Directory | Pending | Needs a primary source. |
| 80 | Bosnian American Islamic and Cultural Center | Grand Prairie | [izbsa.com](https://izbsa.com/dzemati/bosnian-american-islamic-cultural-center-of-north-texas/) | Hold | Pending | Verify identity, eligibility and access. |
| 81 | Dallas Islamic Foundation | Duncanville | [Timetable](https://dallasmasjid.org/prayer) [Directory](https://muslimans.com/mosque/dallas-islamic-foundation-duncanville) [Map](https://noormap.com/m/dallas-islamic-foundation-duncanville-tx) | Integrated | Yes | Salah. Use the iqamah column, including Friday. |
