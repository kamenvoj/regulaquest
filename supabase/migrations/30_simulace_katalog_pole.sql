-- RegulaQuest · 30 · Katalog simulací – skupiny a nové typy subjektů, společná pole (adresa, usazení, IČO),
-- tabulková pole (rozsah péče poskytovatele, jmenování oznámeného subjektu s kódy podle prov. nařízení (EU) 2017/2185),
-- druh produktu (ZP / jiný produkt) a digitální vlastnosti, servis přiřazený k výrobci (všechny nebo vybrané výrobky),
-- smlouvy se zdravotními pojišťovnami. Mění jen nastavení katalogu a ukázková data; lze spustit opakovaně.
-- Nastavení polí se nahradí novou výchozí verzí jen tehdy, pokud je ještě původní z migrace 29 (bez „verze“).

update public.sim_catalog_config set config = $cfg$
{
 "verze": 2,
 "subject_groups": [
  {
   "id": "hs",
   "label": "Hospodářské subjekty (MDR)"
  },
  {
   "id": "pzs",
   "label": "Poskytovatelé a uživatelé ZP"
  },
  {
   "id": "sluzby",
   "label": "Služby a technika"
  },
  {
   "id": "shoda",
   "label": "Posuzování shody a etika"
  },
  {
   "id": "organy",
   "label": "Orgány a instituce"
  },
  {
   "id": "ostatni",
   "label": "Ostatní"
  }
 ],
 "common_subject_fields": [
  {
   "id": "adresa",
   "label": "Adresa",
   "type": "text"
  },
  {
   "id": "usazeni",
   "label": "Usazen",
   "type": "select",
   "options": [
    "ČR",
    "Jiný stát EU",
    "Mimo EU"
   ],
   "list": true
  },
  {
   "id": "ico",
   "label": "IČO (simulované)",
   "type": "text"
  }
 ],
 "subject_types": [
  {
   "id": "vyrobce",
   "label": "Výrobce",
   "group": "hs",
   "fields": [
    {
     "id": "srn",
     "label": "SRN (simulované)",
     "type": "text",
     "list": true
    },
    {
     "id": "prrc",
     "label": "Osoba odpovědná za dodržování předpisů (PRRC) ustanovena",
     "type": "bool"
    },
    {
     "id": "qms",
     "label": "Certifikovaný systém řízení kvality",
     "type": "bool",
     "list": true
    },
    {
     "id": "kryti",
     "label": "Finanční krytí odpovědnosti (čl. 10 odst. 16 MDR)",
     "type": "bool"
    }
   ]
  },
  {
   "id": "zastupce",
   "label": "Zplnomocněný zástupce",
   "group": "hs",
   "fields": [
    {
     "id": "srn",
     "label": "SRN (simulované)",
     "type": "text",
     "list": true
    },
    {
     "id": "prrc",
     "label": "PRRC k dispozici (čl. 15 odst. 6 MDR)",
     "type": "bool"
    }
   ]
  },
  {
   "id": "dovozce",
   "label": "Dovozce",
   "group": "hs",
   "fields": [
    {
     "id": "srn",
     "label": "SRN (simulované)",
     "type": "text",
     "list": true
    }
   ]
  },
  {
   "id": "distributor",
   "label": "Distributor",
   "group": "hs",
   "fields": [
    {
     "id": "iszp",
     "label": "Registrován v ISZP",
     "type": "bool",
     "list": true
    }
   ]
  },
  {
   "id": "sponzor",
   "label": "Sponzor klinické zkoušky",
   "group": "hs",
   "fields": [
    {
     "id": "pravni_zastupce",
     "label": "Právní zástupce v EU (u sponzora mimo EU, čl. 62 odst. 2 MDR)",
     "type": "subject"
    }
   ]
  },
  {
   "id": "poskytovatel",
   "label": "Poskytovatel zdravotních služeb",
   "group": "pzs",
   "fields": [
    {
     "id": "druh",
     "label": "Druh",
     "type": "select",
     "options": [
      "Nemocnice",
      "Ambulantní zařízení",
      "Zubní ordinace",
      "Laboratoř",
      "Domácí péče",
      "Jiné"
     ],
     "list": true
    },
    {
     "id": "luzka",
     "label": "Počet lůžek",
     "type": "number",
     "list": true
    },
    {
     "id": "zrizovatel",
     "label": "Zřizovatel",
     "type": "select",
     "options": [
      "Stát",
      "Kraj",
      "Obec",
      "Soukromý"
     ]
    },
    {
     "id": "verejny_zadavatel",
     "label": "Veřejný zadavatel",
     "type": "bool"
    },
    {
     "id": "oddeleni_zt",
     "label": "Vlastní oddělení zdravotnické techniky",
     "type": "bool"
    },
    {
     "id": "h_pece",
     "label": "Druh a rozsah poskytované péče",
     "type": "heading"
    },
    {
     "id": "pece",
     "label": "Oprávnění k poskytování zdravotních služeb",
     "type": "table",
     "columns": [
      {
       "id": "obor",
       "label": "Obor",
       "type": "select",
       "options": [
        "Všeobecné praktické lékařství",
        "Praktické lékařství pro děti a dorost",
        "Vnitřní lékařství",
        "Kardiologie",
        "Gastroenterologie",
        "Nefrologie",
        "Diabetologie a endokrinologie",
        "Pneumologie a ftizeologie",
        "Neurologie",
        "Psychiatrie",
        "Dermatovenerologie",
        "Infekční lékařství",
        "Geriatrie",
        "Pediatrie",
        "Neonatologie",
        "Gynekologie a porodnictví",
        "Chirurgie",
        "Cévní chirurgie",
        "Kardiochirurgie",
        "Neurochirurgie",
        "Ortopedie a traumatologie pohybového ústrojí",
        "Urologie",
        "Oftalmologie",
        "Otorinolaryngologie",
        "Anesteziologie a intenzivní medicína",
        "Urgentní medicína",
        "Radiologie a zobrazovací metody",
        "Nukleární medicína",
        "Radiační onkologie",
        "Klinická onkologie",
        "Hematologie a transfuzní lékařství",
        "Klinická biochemie",
        "Lékařská mikrobiologie",
        "Patologie",
        "Rehabilitační a fyzikální medicína",
        "Zubní lékařství",
        "Ošetřovatelská péče",
        "Domácí zdravotní péče",
        "Lékárenská péče"
       ]
      },
      {
       "id": "forma",
       "label": "Forma",
       "type": "select",
       "options": [
        "Ambulantní péče",
        "Jednodenní péče",
        "Lůžková péče",
        "Zdravotní péče ve vlastním sociálním prostředí pacienta"
       ]
      },
      {
       "id": "druh",
       "label": "Druh péče",
       "type": "select",
       "options": [
        "Primární ambulantní péče",
        "Specializovaná ambulantní péče",
        "Stacionární péče",
        "Akutní lůžková péče intenzivní",
        "Akutní lůžková péče standardní",
        "Následná lůžková péče",
        "Dlouhodobá lůžková péče",
        "Domácí péče",
        "Paliativní péče",
        "Jiná"
       ]
      }
     ]
    },
    {
     "id": "h_ro",
     "label": "Radiační ochrana",
     "type": "heading"
    },
    {
     "id": "izz_prac",
     "label": "Pracoviště se zdroji ionizujícího záření",
     "type": "bool"
    },
    {
     "id": "ro_rezim",
     "label": "Režim podle atomového zákona",
     "type": "select",
     "options": [
      "Registrant",
      "Držitel povolení"
     ],
     "when": "izz_prac"
    },
    {
     "id": "ro_osoba",
     "label": "Ustanovená osoba",
     "type": "select",
     "options": [
      "Osoba zajišťující radiační ochranu registranta",
      "Dohlížející osoba",
      "Neustanovena"
     ],
     "when": "izz_prac"
    },
    {
     "id": "ro_kat",
     "label": "Kategorie pracoviště",
     "type": "select",
     "options": [
      "I",
      "II",
      "III",
      "IV"
     ],
     "when": "izz_prac"
    },
    {
     "id": "krf",
     "label": "Klinický radiologický fyzik",
     "type": "bool",
     "when": "izz_prac"
    },
    {
     "id": "zps",
     "label": "Provádí zkoušky provozní stálosti",
     "type": "bool",
     "when": "izz_prac"
    }
   ]
  },
  {
   "id": "servis",
   "label": "Servisní organizace",
   "group": "sluzby",
   "fields": [
    {
     "id": "iszp",
     "label": "Registrována v ISZP",
     "type": "bool",
     "list": true
    },
    {
     "id": "btk",
     "label": "Provádí BTK",
     "type": "bool"
    },
    {
     "id": "opravy",
     "label": "Provádí opravy",
     "type": "bool"
    },
    {
     "id": "instruktaze",
     "label": "Provádí instruktáže",
     "type": "bool"
    },
    {
     "id": "elektro",
     "label": "Odborná způsobilost v elektrotechnice (NV 194/2022 Sb.)",
     "type": "bool"
    }
   ]
  },
  {
   "id": "revize",
   "label": "Revizní technik / revizní firma",
   "group": "sluzby",
   "fields": [
    {
     "id": "osvedceni",
     "label": "Osvědčení (číslo)",
     "type": "text",
     "list": true
    },
    {
     "id": "rozsah",
     "label": "Rozsah",
     "type": "text"
    },
    {
     "id": "platnost",
     "label": "Platnost do",
     "type": "date"
    }
   ]
  },
  {
   "id": "ams",
   "label": "Autorizované metrologické středisko",
   "group": "sluzby",
   "fields": [
    {
     "id": "cislo",
     "label": "Číslo autorizace",
     "type": "text",
     "list": true
    },
    {
     "id": "autorizace",
     "label": "Rozsah autorizace (druhy měřidel)",
     "type": "text"
    },
    {
     "id": "platnost",
     "label": "Platnost do",
     "type": "date"
    }
   ]
  },
  {
   "id": "kalib",
   "label": "Akreditovaná kalibrační laboratoř",
   "group": "sluzby",
   "fields": [
    {
     "id": "akreditace",
     "label": "Číslo akreditace",
     "type": "text",
     "list": true
    },
    {
     "id": "rozsah",
     "label": "Rozsah",
     "type": "text"
    },
    {
     "id": "platnost",
     "label": "Platnost do",
     "type": "date"
    }
   ]
  },
  {
   "id": "zkus",
   "label": "Zkušební laboratoř",
   "group": "sluzby",
   "fields": [
    {
     "id": "akreditace",
     "label": "Číslo akreditace",
     "type": "text",
     "list": true
    },
    {
     "id": "normy",
     "label": "Rozsah (normy, např. ČSN EN 60601-1)",
     "type": "text"
    },
    {
     "id": "platnost",
     "label": "Platnost do",
     "type": "date"
    }
   ]
  },
  {
   "id": "hodnoceni_izz",
   "label": "Držitel povolení k hodnocení vlastností zdroje IZ",
   "group": "sluzby",
   "fields": [
    {
     "id": "povoleni",
     "label": "Číslo povolení SÚJB",
     "type": "text",
     "list": true
    },
    {
     "id": "rozsah",
     "label": "Rozsah",
     "type": "multi",
     "options": [
      "Přejímací zkouška",
      "Zkouška dlouhodobé stability"
     ],
     "list": true
    },
    {
     "id": "platnost",
     "label": "Platnost do",
     "type": "date"
    }
   ]
  },
  {
   "id": "nb",
   "label": "Oznámený subjekt",
   "group": "shoda",
   "fields": [
    {
     "id": "cislo",
     "label": "Identifikační číslo (simulované)",
     "type": "text",
     "list": true
    },
    {
     "id": "lhuta",
     "label": "Obvyklá doba posouzení (týdny)",
     "type": "number"
    },
    {
     "id": "jmenovani",
     "label": "Jmenování",
     "type": "table",
     "columns": [
      {
       "id": "predpis",
       "label": "Předpis",
       "type": "select",
       "options": [
        "MDR",
        "IVDR"
       ]
      },
      {
       "id": "kody",
       "label": "Kódy (prov. nařízení 2017/2185)",
       "type": "codes",
       "codelist": "nb",
       "filter_by": "predpis",
       "filter_map": {
        "MDR": "MD",
        "IVDR": "IV"
       }
      },
      {
       "id": "od",
       "label": "Od",
       "type": "date"
      },
      {
       "id": "do",
       "label": "Do",
       "type": "date"
      },
      {
       "id": "stav",
       "label": "Stav",
       "type": "select",
       "options": [
        "Platné",
        "Pozastavené",
        "Omezené",
        "Zrušené"
       ]
      }
     ]
    }
   ]
  },
  {
   "id": "ek",
   "label": "Etická komise",
   "group": "shoda",
   "fields": [
    {
     "id": "druh",
     "label": "Druh",
     "type": "select",
     "options": [
      "Etická komise poskytovatele",
      "Etická komise pro multicentrické studie"
     ],
     "list": true
    },
    {
     "id": "lhuta",
     "label": "Lhůta pro stanovisko (dny)",
     "type": "number"
    }
   ]
  },
  {
   "id": "organ",
   "label": "Státní / dozorový orgán",
   "group": "organy",
   "fields": [
    {
     "id": "oblast",
     "label": "Působnost",
     "type": "select",
     "options": [
      "Zdravotnické prostředky",
      "Metrologie",
      "Normalizace a metrologie (ÚNMZ)",
      "Radiační ochrana",
      "Ochrana osobních údajů",
      "Kybernetická bezpečnost",
      "Veřejné zakázky",
      "Ministerstvo",
      "Krajský úřad",
      "Příslušný orgán jiného státu"
     ],
     "list": true
    }
   ]
  },
  {
   "id": "pojistovna",
   "label": "Zdravotní pojišťovna",
   "group": "organy",
   "fields": [
    {
     "id": "kod",
     "label": "Kód pojišťovny (simulovaný)",
     "type": "text",
     "list": true
    }
   ]
  },
  {
   "id": "media",
   "label": "Média",
   "group": "ostatni",
   "fields": [
    {
     "id": "druh",
     "label": "Druh",
     "type": "select",
     "options": [
      "Celostátní",
      "Regionální",
      "Odborné"
     ],
     "list": true
    }
   ]
  },
  {
   "id": "pacient",
   "label": "Pacient / pacientská organizace",
   "group": "ostatni",
   "fields": [
    {
     "id": "role",
     "label": "Role",
     "type": "select",
     "options": [
      "Pacient",
      "Zákonný zástupce",
      "Pacientská organizace"
     ],
     "list": true
    }
   ]
  },
  {
   "id": "jiny",
   "label": "Jiný subjekt",
   "group": "ostatni",
   "fields": [
    {
     "id": "popis",
     "label": "Popis",
     "type": "text",
     "list": true
    }
   ]
  }
 ],
 "product_kinds": [
  {
   "id": "zp",
   "label": "Zdravotnický prostředek"
  },
  {
   "id": "jiny",
   "label": "Jiný produkt (IT systém, software, zařízení…)"
  }
 ],
 "product_fields": [
  {
   "id": "druh_jiny",
   "label": "Druh produktu",
   "type": "select",
   "options": [
    "Informační systém",
    "Software",
    "Síťové / IT zařízení",
    "Jiné"
   ],
   "scope": "jiny",
   "list": true
  },
  {
   "id": "ucel",
   "label": "Určený účel",
   "type": "text"
  },
  {
   "id": "trida",
   "label": "Třída rizika",
   "type": "select",
   "options": [
    "I",
    "Is",
    "Im",
    "Ir",
    "IIa",
    "IIb",
    "III"
   ],
   "scope": "zp",
   "list": true
  },
  {
   "id": "pravidlo",
   "label": "Pravidlo klasifikace (např. pravidlo 11)",
   "type": "text",
   "scope": "zp"
  },
  {
   "id": "emdn",
   "label": "Kód nomenklatury EMDN (simulovaný)",
   "type": "text",
   "scope": "zp"
  },
  {
   "id": "aktivni",
   "label": "Aktivní zdravotnický prostředek",
   "type": "bool",
   "scope": "zp"
  },
  {
   "id": "implant",
   "label": "Implantabilní",
   "type": "bool",
   "scope": "zp"
  },
  {
   "id": "sterilni",
   "label": "Sterilní",
   "type": "bool",
   "scope": "zp"
  },
  {
   "id": "pouziti",
   "label": "Použití",
   "type": "select",
   "options": [
    "Jednorázový",
    "Opakovaně použitelný"
   ],
   "scope": "zp"
  },
  {
   "id": "zivotnost",
   "label": "Životnost (roky)",
   "type": "number"
  },
  {
   "id": "btk",
   "label": "Interval BTK (měsíce)",
   "type": "number",
   "scope": "zp"
  },
  {
   "id": "revize",
   "label": "Interval elektrorevize (měsíce)",
   "type": "number",
   "scope": "zp"
  },
  {
   "id": "software",
   "label": "Obsahuje software",
   "type": "bool",
   "scope": "zp"
  },
  {
   "id": "mdsw",
   "label": "Samostatný software (MDSW)",
   "type": "bool",
   "when": "software",
   "scope": "zp"
  },
  {
   "id": "sw_trida",
   "label": "Bezpečnostní třída SW (IEC 62304)",
   "type": "select",
   "options": [
    "A",
    "B",
    "C"
   ],
   "when": "software",
   "scope": "zp"
  },
  {
   "id": "mereni",
   "label": "Má měřicí funkci",
   "type": "bool",
   "scope": "zp",
   "list": true
  },
  {
   "id": "velicina",
   "label": "Měřená veličina",
   "type": "text",
   "when": "mereni",
   "scope": "zp"
  },
  {
   "id": "stanovene",
   "label": "Stanovené měřidlo",
   "type": "bool",
   "when": "mereni",
   "scope": "zp"
  },
  {
   "id": "overeni",
   "label": "Doba platnosti ověření (roky)",
   "type": "number",
   "when": "mereni",
   "scope": "zp"
  },
  {
   "id": "kalibrace",
   "label": "Interval kalibrace (měsíce, u nestanovených)",
   "type": "number",
   "when": "mereni",
   "scope": "zp"
  },
  {
   "id": "izz",
   "label": "Obsahuje zdroj ionizujícího záření",
   "type": "bool",
   "scope": "zp",
   "list": true
  },
  {
   "id": "izz_kat",
   "label": "Kategorie zdroje",
   "type": "select",
   "options": [
    "Nevýznamný",
    "Drobný",
    "Jednoduchý",
    "Významný",
    "Velmi významný"
   ],
   "when": "izz",
   "scope": "zp"
  },
  {
   "id": "pz",
   "label": "Přejímací zkouška nutná",
   "type": "bool",
   "when": "izz",
   "scope": "zp"
  },
  {
   "id": "zds",
   "label": "Zkouška dlouhodobé stability – interval (měsíce)",
   "type": "number",
   "when": "izz",
   "scope": "zp"
  },
  {
   "id": "zps",
   "label": "Zkouška provozní stálosti – interval (měsíce)",
   "type": "number",
   "when": "izz",
   "scope": "zp"
  },
  {
   "id": "h_dig",
   "label": "Digitální vlastnosti (kyberbezpečnost, GDPR, AI)",
   "type": "heading"
  },
  {
   "id": "sit",
   "label": "Připojení k síti",
   "type": "bool"
  },
  {
   "id": "osobni",
   "label": "Zpracovává osobní údaje",
   "type": "bool"
  },
  {
   "id": "ai",
   "label": "Obsahuje AI",
   "type": "bool"
  },
  {
   "id": "ai_funkce",
   "label": "Funkce AI",
   "type": "text",
   "when": "ai"
  },
  {
   "id": "kriticnost",
   "label": "Kritičnost pro provoz",
   "type": "select",
   "options": [
    "Nízká",
    "Střední",
    "Vysoká"
   ]
  },
  {
   "id": "is",
   "label": "Součást informačního systému nemocnice",
   "type": "bool"
  }
 ],
 "model_fields": [
  {
   "id": "basic_udi",
   "label": "Basic UDI-DI (simulované)",
   "type": "text"
  },
  {
   "id": "udi_di",
   "label": "UDI-DI (simulované)",
   "type": "text"
  },
  {
   "id": "kat",
   "label": "Katalogové číslo",
   "type": "text"
  },
  {
   "id": "sw",
   "label": "Verze softwaru",
   "type": "text"
  },
  {
   "id": "uvedeno",
   "label": "Uvedeno na trh",
   "type": "date"
  },
  {
   "id": "stav",
   "label": "Stav na trhu",
   "type": "select",
   "options": [
    "Na trhu",
    "Ukončena výroba",
    "Stažen z trhu"
   ]
  },
  {
   "id": "cena",
   "label": "Orientační cena (Kč)",
   "type": "number"
  }
 ],
 "unit_fields": [
  {
   "id": "sn",
   "label": "Výrobní číslo",
   "type": "text"
  },
  {
   "id": "inv",
   "label": "Inventární číslo",
   "type": "text"
  },
  {
   "id": "umisteni",
   "label": "Umístění",
   "type": "text"
  },
  {
   "id": "porizeni",
   "label": "Datum pořízení",
   "type": "date"
  },
  {
   "id": "instalace",
   "label": "Datum instalace",
   "type": "date"
  },
  {
   "id": "vlastnictvi",
   "label": "Vlastnictví",
   "type": "select",
   "options": [
    "Vlastní",
    "Pronájem",
    "Zápůjčka"
   ]
  },
  {
   "id": "sw",
   "label": "Verze softwaru",
   "type": "text"
  },
  {
   "id": "btk_posl",
   "label": "Poslední BTK",
   "type": "date"
  },
  {
   "id": "revize_posl",
   "label": "Poslední elektrorevize",
   "type": "date"
  },
  {
   "id": "overeni_posl",
   "label": "Poslední ověření / kalibrace",
   "type": "date"
  },
  {
   "id": "zps_posl",
   "label": "Poslední zkouška provozní stálosti",
   "type": "date"
  },
  {
   "id": "zds_posl",
   "label": "Poslední zkouška dlouhodobé stability",
   "type": "date"
  },
  {
   "id": "stav",
   "label": "Stav",
   "type": "select",
   "options": [
    "V provozu",
    "Mimo provoz",
    "V opravě",
    "Ztracen / odcizen",
    "Vyřazen"
   ]
  }
 ],
 "relation_kinds": [
  {
   "id": "distribuuje",
   "label": "Distribuuje",
   "target": "model"
  },
  {
   "id": "dovazi",
   "label": "Dováží",
   "target": "model"
  },
  {
   "id": "servisuje",
   "label": "Oprávněný servis",
   "target": "subject",
   "target_types": [
    "vyrobce"
   ],
   "covers_models": true
  },
  {
   "id": "certifikoval",
   "label": "Certifikoval (oznámený subjekt)",
   "target": "model"
  },
  {
   "id": "zastupuje",
   "label": "Zastupuje výrobce",
   "target": "subject",
   "target_types": [
    "vyrobce"
   ]
  },
  {
   "id": "dodava",
   "label": "Dodává poskytovateli",
   "target": "subject",
   "target_types": [
    "poskytovatel"
   ]
  },
  {
   "id": "servis_smlouva",
   "label": "Má servisní smlouvu s",
   "target": "subject",
   "target_types": [
    "poskytovatel"
   ]
  },
  {
   "id": "reviduje",
   "label": "Provádí revize u",
   "target": "subject",
   "target_types": [
    "poskytovatel"
   ]
  },
  {
   "id": "overuje",
   "label": "Ověřuje měřidla u",
   "target": "subject",
   "target_types": [
    "poskytovatel"
   ]
  },
  {
   "id": "kalibruje",
   "label": "Kalibruje pro",
   "target": "subject"
  },
  {
   "id": "hodnoti_izz",
   "label": "Provádí přejímací zkoušky / zkoušky dlouhodobé stability u",
   "target": "subject",
   "target_types": [
    "poskytovatel"
   ]
  },
  {
   "id": "pronajima",
   "label": "Pronajímá / zapůjčuje",
   "target": "subject",
   "target_types": [
    "poskytovatel"
   ]
  },
  {
   "id": "sponzoruje",
   "label": "Je sponzorem studie u",
   "target": "subject",
   "target_types": [
    "poskytovatel"
   ]
  },
  {
   "id": "pojistovna",
   "label": "Má smlouvu se zdravotní pojišťovnou",
   "target": "subject",
   "target_types": [
    "pojistovna"
   ],
   "fields": [
    {
     "id": "obory",
     "label": "Smluvní obory",
     "type": "multi",
     "options": [
      "Všeobecné praktické lékařství",
      "Praktické lékařství pro děti a dorost",
      "Vnitřní lékařství",
      "Kardiologie",
      "Gastroenterologie",
      "Nefrologie",
      "Diabetologie a endokrinologie",
      "Pneumologie a ftizeologie",
      "Neurologie",
      "Psychiatrie",
      "Dermatovenerologie",
      "Infekční lékařství",
      "Geriatrie",
      "Pediatrie",
      "Neonatologie",
      "Gynekologie a porodnictví",
      "Chirurgie",
      "Cévní chirurgie",
      "Kardiochirurgie",
      "Neurochirurgie",
      "Ortopedie a traumatologie pohybového ústrojí",
      "Urologie",
      "Oftalmologie",
      "Otorinolaryngologie",
      "Anesteziologie a intenzivní medicína",
      "Urgentní medicína",
      "Radiologie a zobrazovací metody",
      "Nukleární medicína",
      "Radiační onkologie",
      "Klinická onkologie",
      "Hematologie a transfuzní lékařství",
      "Klinická biochemie",
      "Lékařská mikrobiologie",
      "Patologie",
      "Rehabilitační a fyzikální medicína",
      "Zubní lékařství",
      "Ošetřovatelská péče",
      "Domácí zdravotní péče",
      "Lékárenská péče"
     ]
    }
   ]
  },
  {
   "id": "dozoruje",
   "label": "Dozoruje",
   "target": "subject"
  }
 ],
 "relation_fields": [
  {
   "id": "od",
   "label": "Platí od",
   "type": "date"
  },
  {
   "id": "do",
   "label": "Platí do",
   "type": "date"
  },
  {
   "id": "cislo",
   "label": "Číslo smlouvy / certifikátu",
   "type": "text"
  },
  {
   "id": "rozsah",
   "label": "Rozsah",
   "type": "text"
  },
  {
   "id": "poznamka",
   "label": "Poznámka",
   "type": "text"
  }
 ],
 "codelists": {
  "nb": [
   {
    "code": "MDA 0101",
    "label": "Aktivní implantabilní prostředky pro stimulaci/inhibici/monitorování"
   },
   {
    "code": "MDA 0102",
    "label": "Aktivní implantabilní prostředky podávající léčiva nebo jiné látky"
   },
   {
    "code": "MDA 0103",
    "label": "Aktivní implantabilní prostředky podporující nebo nahrazující funkce orgánů"
   },
   {
    "code": "MDA 0104",
    "label": "Aktivní implantabilní prostředky využívající záření a jiné aktivní implantabilní prostředky"
   },
   {
    "code": "MDA 0201",
    "label": "Aktivní neimplantabilní zobrazovací prostředky využívající ionizující záření"
   },
   {
    "code": "MDA 0202",
    "label": "Aktivní neimplantabilní zobrazovací prostředky využívající neionizující záření"
   },
   {
    "code": "MDA 0203",
    "label": "Aktivní neimplantabilní prostředky pro monitorování vitálních fyziologických parametrů"
   },
   {
    "code": "MDA 0204",
    "label": "Jiné aktivní neimplantabilní prostředky pro monitorování a/nebo diagnostiku"
   },
   {
    "code": "MDA 0301",
    "label": "Aktivní neimplantabilní prostředky využívající ionizující záření"
   },
   {
    "code": "MDA 0302",
    "label": "Aktivní neimplantabilní prostředky využívající neionizující záření"
   },
   {
    "code": "MDA 0303",
    "label": "Aktivní neimplantabilní prostředky využívající hypertermii/hypotermii"
   },
   {
    "code": "MDA 0304",
    "label": "Aktivní neimplantabilní prostředky pro terapii rázovou vlnou (litotripsi)"
   },
   {
    "code": "MDA 0305",
    "label": "Aktivní neimplantabilní prostředky pro stimulaci nebo inhibici"
   },
   {
    "code": "MDA 0306",
    "label": "Aktivní neimplantabilní prostředky pro mimotělní oběh, podávání nebo odstraňování látek a hemaferézu"
   },
   {
    "code": "MDA 0307",
    "label": "Aktivní neimplantabilní respirační prostředky"
   },
   {
    "code": "MDA 0308",
    "label": "Aktivní neimplantabilní prostředky pro péči o rány a kůži"
   },
   {
    "code": "MDA 0309",
    "label": "Aktivní neimplantabilní oftalmologické prostředky"
   },
   {
    "code": "MDA 0310",
    "label": "Aktivní neimplantabilní prostředky pro ušní, nosní a krční lékařství"
   },
   {
    "code": "MDA 0311",
    "label": "Aktivní neimplantabilní stomatologické prostředky"
   },
   {
    "code": "MDA 0312",
    "label": "Jiné aktivní neimplantabilní chirurgické prostředky"
   },
   {
    "code": "MDA 0313",
    "label": "Aktivní neimplantabilní protézy, prostředky pro rehabilitaci a prostředky pro polohování a přepravu pacientů"
   },
   {
    "code": "MDA 0314",
    "label": "Aktivní neimplantabilní prostředky pro zpracování a uchovávání lidských buněk, tkání nebo orgánů včetně IVF a asistované reprodukce"
   },
   {
    "code": "MDA 0315",
    "label": "Software"
   },
   {
    "code": "MDA 0316",
    "label": "Systémy pro rozvod medicinálních plynů a jejich části"
   },
   {
    "code": "MDA 0317",
    "label": "Aktivní neimplantabilní prostředky pro čištění, dezinfekci a sterilizaci"
   },
   {
    "code": "MDA 0318",
    "label": "Jiné aktivní neimplantabilní prostředky"
   },
   {
    "code": "MDN 1101",
    "label": "Neaktivní kardiovaskulární, cévní a neurovaskulární implantáty"
   },
   {
    "code": "MDN 1102",
    "label": "Neaktivní osteo- a ortopedické implantáty"
   },
   {
    "code": "MDN 1103",
    "label": "Neaktivní dentální implantáty a dentální materiály"
   },
   {
    "code": "MDN 1104",
    "label": "Neaktivní implantáty měkkých tkání a jiné implantáty"
   },
   {
    "code": "MDN 1201",
    "label": "Neaktivní neimplantabilní prostředky pro anestezii, urgentní a intenzivní péči"
   },
   {
    "code": "MDN 1202",
    "label": "Neaktivní neimplantabilní prostředky pro podávání, vedení a odstraňování látek, včetně prostředků pro dialýzu"
   },
   {
    "code": "MDN 1203",
    "label": "Neaktivní neimplantabilní vodicí katetry, balonkové katetry, vodicí dráty, zavaděče, filtry a související nástroje"
   },
   {
    "code": "MDN 1204",
    "label": "Neaktivní neimplantabilní prostředky pro péči o rány a kůži"
   },
   {
    "code": "MDN 1205",
    "label": "Neaktivní neimplantabilní ortopedické a rehabilitační prostředky"
   },
   {
    "code": "MDN 1206",
    "label": "Neaktivní neimplantabilní oftalmologické prostředky"
   },
   {
    "code": "MDN 1207",
    "label": "Neaktivní neimplantabilní diagnostické prostředky"
   },
   {
    "code": "MDN 1208",
    "label": "Neaktivní neimplantabilní nástroje"
   },
   {
    "code": "MDN 1209",
    "label": "Neaktivní neimplantabilní dentální materiály"
   },
   {
    "code": "MDN 1210",
    "label": "Neaktivní neimplantabilní prostředky pro antikoncepci nebo prevenci přenosu pohlavně přenosných nemocí"
   },
   {
    "code": "MDN 1211",
    "label": "Neaktivní neimplantabilní prostředky pro dezinfekci, čištění a oplachování"
   },
   {
    "code": "MDN 1212",
    "label": "Neaktivní neimplantabilní prostředky pro zpracování a uchovávání lidských buněk, tkání nebo orgánů včetně IVF a asistované reprodukce"
   },
   {
    "code": "MDN 1213",
    "label": "Neaktivní neimplantabilní prostředky složené z látek určených k zavedení do těla tělním otvorem nebo přes kůži"
   },
   {
    "code": "MDN 1214",
    "label": "Obecné neaktivní neimplantabilní prostředky používané ve zdravotní péči a jiné neaktivní neimplantabilní prostředky"
   },
   {
    "code": "MDS 1001",
    "label": "Prostředky obsahující léčivé látky"
   },
   {
    "code": "MDS 1002",
    "label": "Prostředky vyrobené s využitím tkání nebo buněk lidského původu nebo jejich derivátů"
   },
   {
    "code": "MDS 1003",
    "label": "Prostředky vyrobené s využitím tkání nebo buněk živočišného původu nebo jejich derivátů"
   },
   {
    "code": "MDS 1004",
    "label": "Prostředky, které jsou zároveň strojním zařízením podle směrnice 2006/42/ES"
   },
   {
    "code": "MDS 1005",
    "label": "Prostředky ve sterilním stavu"
   },
   {
    "code": "MDS 1006",
    "label": "Opakovaně použitelné chirurgické nástroje"
   },
   {
    "code": "MDS 1007",
    "label": "Prostředky obsahující nanomateriál nebo z něj sestávající"
   },
   {
    "code": "MDS 1008",
    "label": "Prostředky s biologicky aktivními povlaky a/nebo materiály nebo zcela či převážně vstřebávané či lokálně rozptýlené v těle nebo podléhající v těle chemické změně"
   },
   {
    "code": "MDS 1009",
    "label": "Prostředky obsahující software / využívající software / řízené softwarem, včetně prostředků k řízení, monitorování nebo přímému ovlivňování činnosti aktivních prostředků"
   },
   {
    "code": "MDS 1010",
    "label": "Prostředky s měřicí funkcí"
   },
   {
    "code": "MDS 1011",
    "label": "Prostředky v systémech nebo soupravách"
   },
   {
    "code": "MDS 1012",
    "label": "Výrobky bez určeného lékařského účelu uvedené v příloze XVI MDR"
   },
   {
    "code": "MDS 1013",
    "label": "Implantabilní prostředky na zakázku třídy III"
   },
   {
    "code": "MDS 1014",
    "label": "Prostředky obsahující jako nedílnou součást diagnostický zdravotnický prostředek in vitro"
   },
   {
    "code": "MDT 2001",
    "label": "Prostředky vyrobené zpracováním kovů"
   },
   {
    "code": "MDT 2002",
    "label": "Prostředky vyrobené zpracováním plastů"
   },
   {
    "code": "MDT 2003",
    "label": "Prostředky vyrobené zpracováním nekovových minerálních materiálů (např. sklo, keramika)"
   },
   {
    "code": "MDT 2004",
    "label": "Prostředky vyrobené zpracováním nekovových nerostných materiálů (např. textil, pryž, kůže, papír)"
   },
   {
    "code": "MDT 2005",
    "label": "Prostředky vyrobené s využitím biotechnologií"
   },
   {
    "code": "MDT 2006",
    "label": "Prostředky vyrobené chemickým zpracováním"
   },
   {
    "code": "MDT 2007",
    "label": "Prostředky vyžadující znalosti o výrobě léčivých přípravků"
   },
   {
    "code": "MDT 2008",
    "label": "Prostředky vyrobené v čistých prostorách a souvisejících řízených prostředích"
   },
   {
    "code": "MDT 2009",
    "label": "Prostředky vyrobené zpracováním materiálů lidského, živočišného nebo mikrobiálního původu"
   },
   {
    "code": "MDT 2010",
    "label": "Prostředky vyrobené s využitím elektronických součástek včetně komunikačních zařízení"
   },
   {
    "code": "MDT 2011",
    "label": "Prostředky vyžadující balení včetně označování"
   },
   {
    "code": "MDT 2012",
    "label": "Prostředky vyžadující instalaci, renovaci"
   },
   {
    "code": "MDT 2013",
    "label": "Prostředky, které prošly obnovou (reprocessing)"
   },
   {
    "code": "IVR 0101",
    "label": "Prostředky ke stanovení znaků systému AB0"
   },
   {
    "code": "IVR 0102",
    "label": "Prostředky ke stanovení znaků systému Rh"
   },
   {
    "code": "IVR 0103",
    "label": "Prostředky ke stanovení znaků systému Kell"
   },
   {
    "code": "IVR 0104",
    "label": "Prostředky ke stanovení znaků systému Kidd"
   },
   {
    "code": "IVR 0105",
    "label": "Prostředky ke stanovení znaků systému Duffy"
   },
   {
    "code": "IVR 0106",
    "label": "Jiné prostředky pro určování krevních skupin"
   },
   {
    "code": "IVR 0201",
    "label": "Prostředky pro tkáňovou typizaci (HLA A, B, DR) k zajištění imunologické kompatibility"
   },
   {
    "code": "IVR 0202",
    "label": "Jiné prostředky pro tkáňovou typizaci"
   },
   {
    "code": "IVR 0301",
    "label": "Prostředky pro screening, diagnostiku, stanovení stadia nebo monitorování nádorových onemocnění"
   },
   {
    "code": "IVR 0302",
    "label": "Jiné prostředky pro markery nádorových onemocnění a nezhoubných nádorů"
   },
   {
    "code": "IVR 0401",
    "label": "Prostředky pro screening/potvrzení vrozených/dědičných poruch"
   },
   {
    "code": "IVR 0402",
    "label": "Prostředky pro predikci rizika a prognózy genetických onemocnění/poruch"
   },
   {
    "code": "IVR 0403",
    "label": "Jiné prostředky pro genetické testování člověka"
   },
   {
    "code": "IVR 0501",
    "label": "Prostředky pro prenatální screening imunitního stavu žen vůči přenosným agens"
   },
   {
    "code": "IVR 0502",
    "label": "Prostředky k průkazu přenosných agens nebo expozice jim v krvi, krevních složkách, buňkách, tkáních nebo orgánech"
   },
   {
    "code": "IVR 0503",
    "label": "Prostředky k průkazu infekčních agens nebo expozice jim, včetně pohlavně přenosných"
   },
   {
    "code": "IVR 0504",
    "label": "Prostředky ke stanovení infekční nálože, stavu infekčního onemocnění nebo k monitorování léčby"
   },
   {
    "code": "IVR 0505",
    "label": "Prostředky pro kultivaci/izolaci/identifikaci infekčních agens a nakládání s nimi"
   },
   {
    "code": "IVR 0506",
    "label": "Jiné prostředky ke stanovení markerů infekcí/imunitního stavu"
   },
   {
    "code": "IVR 0601",
    "label": "Prostředky pro screening/potvrzení specifických poruch/postižení"
   },
   {
    "code": "IVR 0602",
    "label": "Prostředky pro screening, stanovení nebo monitorování fyziologických markerů určitého onemocnění"
   },
   {
    "code": "IVR 0603",
    "label": "Prostředky pro screening, potvrzení/stanovení nebo monitorování alergií a intolerancí"
   },
   {
    "code": "IVR 0604",
    "label": "Jiné prostředky pro určité onemocnění"
   },
   {
    "code": "IVR 0605",
    "label": "Prostředky pro monitorování hladin léčivých přípravků, látek nebo biologických složek"
   },
   {
    "code": "IVR 0606",
    "label": "Prostředky pro stanovení stadia neinfekčních onemocnění"
   },
   {
    "code": "IVR 0607",
    "label": "Prostředky pro zjištění těhotenství nebo testování plodnosti"
   },
   {
    "code": "IVR 0608",
    "label": "Prostředky pro screening, stanovení nebo monitorování fyziologických markerů"
   },
   {
    "code": "IVR 0609",
    "label": "Jiné prostředky k určení nebo monitorování fyziologického stavu a léčebných opatření"
   },
   {
    "code": "IVR 0701",
    "label": "Kontroly bez přiřazené kvantitativní hodnoty"
   },
   {
    "code": "IVR 0702",
    "label": "Kontroly bez přiřazené kvalitativní hodnoty"
   },
   {
    "code": "IVR 0801",
    "label": "Prostředky podle bodu 2.5 (pravidlo 5) písm. a) přílohy VIII IVDR"
   },
   {
    "code": "IVR 0802",
    "label": "Přístroje určené specificky pro diagnostické postupy in vitro podle bodu 2.5 (pravidlo 5) písm. b) přílohy VIII IVDR"
   },
   {
    "code": "IVR 0803",
    "label": "Nádobky na vzorky podle bodu 2.5 (pravidlo 5) písm. c) přílohy VIII IVDR"
   },
   {
    "code": "IVS 1001",
    "label": "Prostředky pro vyšetření v místě péče (near-patient testing)"
   },
   {
    "code": "IVS 1002",
    "label": "Prostředky pro sebetestování"
   },
   {
    "code": "IVS 1003",
    "label": "Prostředky pro doprovodnou diagnostiku"
   },
   {
    "code": "IVS 1004",
    "label": "Prostředky vyrobené s využitím tkání nebo buněk lidského původu nebo jejich derivátů"
   },
   {
    "code": "IVS 1005",
    "label": "Prostředky ve sterilním stavu"
   },
   {
    "code": "IVS 1006",
    "label": "Kalibrátory (bod 1.5 přílohy VIII IVDR)"
   },
   {
    "code": "IVS 1007",
    "label": "Kontrolní materiály s přiřazenými kvantitativními nebo kvalitativními hodnotami"
   },
   {
    "code": "IVS 1008",
    "label": "Přístroje, zařízení, systémy nebo aparáty"
   },
   {
    "code": "IVS 1009",
    "label": "Software, který je sám prostředkem, včetně aplikací a softwaru pro analýzu dat"
   },
   {
    "code": "IVS 1010",
    "label": "Prostředky obsahující software / využívající software / řízené softwarem"
   },
   {
    "code": "IVT 2001",
    "label": "Diagnostické prostředky in vitro vyrobené zpracováním kovů"
   },
   {
    "code": "IVT 2002",
    "label": "Diagnostické prostředky in vitro vyrobené zpracováním plastů"
   },
   {
    "code": "IVT 2003",
    "label": "Diagnostické prostředky in vitro vyrobené zpracováním nekovových minerálních materiálů (např. sklo, keramika)"
   },
   {
    "code": "IVT 2004",
    "label": "Diagnostické prostředky in vitro vyrobené zpracováním nekovových nerostných materiálů (např. textil, pryž, kůže, papír)"
   },
   {
    "code": "IVT 2005",
    "label": "Diagnostické prostředky in vitro vyrobené s využitím biotechnologií"
   },
   {
    "code": "IVT 2006",
    "label": "Diagnostické prostředky in vitro vyrobené chemickým zpracováním"
   },
   {
    "code": "IVT 2007",
    "label": "Diagnostické prostředky in vitro vyžadující znalosti o výrobě léčivých přípravků"
   },
   {
    "code": "IVT 2008",
    "label": "Diagnostické prostředky in vitro vyrobené v čistých prostorách a souvisejících řízených prostředích"
   },
   {
    "code": "IVT 2009",
    "label": "Diagnostické prostředky in vitro vyrobené zpracováním materiálů lidského, živočišného nebo mikrobiálního původu"
   },
   {
    "code": "IVT 2010",
    "label": "Diagnostické prostředky in vitro vyrobené s využitím elektronických součástek včetně komunikačních zařízení"
   },
   {
    "code": "IVT 2011",
    "label": "Diagnostické prostředky in vitro vyžadující balení včetně označování"
   },
   {
    "code": "IVP 3001",
    "label": "Vyžadující znalosti aglutinačních testů"
   },
   {
    "code": "IVP 3002",
    "label": "Vyžadující znalosti biochemie"
   },
   {
    "code": "IVP 3003",
    "label": "Vyžadující znalosti chromatografie"
   },
   {
    "code": "IVP 3004",
    "label": "Vyžadující znalosti analýzy chromozomů"
   },
   {
    "code": "IVP 3005",
    "label": "Vyžadující znalosti koagulometrie"
   },
   {
    "code": "IVP 3006",
    "label": "Vyžadující znalosti průtokové cytometrie"
   },
   {
    "code": "IVP 3007",
    "label": "Vyžadující znalosti imunoanalýz"
   },
   {
    "code": "IVP 3008",
    "label": "Vyžadující znalosti testů založených na lyzi"
   },
   {
    "code": "IVP 3009",
    "label": "Vyžadující znalosti měření radioaktivity"
   },
   {
    "code": "IVP 3010",
    "label": "Vyžadující znalosti mikroskopie"
   },
   {
    "code": "IVP 3011",
    "label": "Vyžadující znalosti molekulárně biologického testování"
   },
   {
    "code": "IVP 3012",
    "label": "Vyžadující znalosti fyzikální chemie včetně elektrochemie"
   },
   {
    "code": "IVP 3013",
    "label": "Vyžadující znalosti spektroskopie"
   },
   {
    "code": "IVP 3014",
    "label": "Vyžadující znalosti testů buněčných funkcí"
   },
   {
    "code": "IVD 4001",
    "label": "Vyžadující znalosti bakteriologie"
   },
   {
    "code": "IVD 4002",
    "label": "Vyžadující znalosti klinické chemie/biochemie"
   },
   {
    "code": "IVD 4003",
    "label": "Vyžadující znalosti průkazu přenosných agens"
   },
   {
    "code": "IVD 4004",
    "label": "Vyžadující znalosti genetiky"
   },
   {
    "code": "IVD 4005",
    "label": "Vyžadující znalosti hematologie/hemostázy včetně poruch koagulace"
   },
   {
    "code": "IVD 4006",
    "label": "Vyžadující znalosti histokompatibility a imunogenetiky"
   },
   {
    "code": "IVD 4007",
    "label": "Vyžadující znalosti imunohistochemie/histologie"
   },
   {
    "code": "IVD 4008",
    "label": "Vyžadující znalosti imunologie"
   },
   {
    "code": "IVD 4009",
    "label": "Vyžadující znalosti molekulární biologie/diagnostiky"
   },
   {
    "code": "IVD 4010",
    "label": "Vyžadující znalosti mykologie"
   },
   {
    "code": "IVD 4011",
    "label": "Vyžadující znalosti parazitologie"
   },
   {
    "code": "IVD 4012",
    "label": "Vyžadující znalosti virologie"
   }
  ]
 }
}
$cfg$::jsonb, updated_at = now() where id = 1 and coalesce((config->>'verze')::int, 1) < 2;

-- „Sídlo“ → „Adresa“ (společné pole všech subjektů)
update public.sim_subjects set data = (data - 'sidlo') || jsonb_build_object('adresa', data->>'sidlo')
where data ? 'sidlo' and not data ? 'adresa';
-- ukázková data na nová pole
update public.sim_subjects set data = data || '{"usazeni": "ČR"}' where id in ('s-medivia', 's-medidistrib', 's-servisplus', 's-lipovec', 's-bor', 's-ams1') and not data ? 'usazeni';

update public.sim_subjects set data = (data - 'zkousky' - 'revize') || '{"btk": true, "opravy": true, "instruktaze": true, "elektro": true, "iszp": true}'::jsonb
  where id = 's-servisplus' and data ? 'zkousky';
update public.sim_subjects set data = (data - 'rozsah') || jsonb_build_object('jmenovani', jsonb_build_array(jsonb_build_object(
    'predpis', 'MDR', 'kody', jsonb_build_array('MDA 0201', 'MDA 0203', 'MDA 0306', 'MDS 1009', 'MDS 1010'), 'od', '2020-06-01', 'do', '2028-05-31', 'stav', 'Platné')))
  where id = 's-nb0123' and data ? 'rozsah';
update public.sim_subjects set data = data || '{"zrizovatel": "Kraj", "verejny_zadavatel": true, "oddeleni_zt": true, "izz_prac": true, "ro_rezim": "Držitel povolení", "ro_osoba": "Dohlížející osoba", "ro_kat": "II", "krf": true, "zps": true,
  "pece": [{"obor": "Vnitřní lékařství", "forma": "Lůžková péče", "druh": "Akutní lůžková péče standardní"},
           {"obor": "Anesteziologie a intenzivní medicína", "forma": "Lůžková péče", "druh": "Akutní lůžková péče intenzivní"},
           {"obor": "Radiologie a zobrazovací metody", "forma": "Ambulantní péče", "druh": "Specializovaná ambulantní péče"}]}'
  where id = 's-lipovec' and not data ? 'pece';
update public.sim_subjects set data = data || '{"zrizovatel": "Obec", "verejny_zadavatel": true, "pece": [{"obor": "Vnitřní lékařství", "forma": "Lůžková péče", "druh": "Akutní lůžková péče standardní"}]}'
  where id = 's-bor' and not data ? 'pece';
update public.sim_subjects set data = data || '{"cislo": "SIM-AMS-K-17"}' where id = 's-ams1' and not data ? 'cislo';
update public.sim_products set data = data || '{"izz_kat": "Významný", "pz": true, "zds": 12}' where id = 'p-rtg-mobil' and data->>'izz_kat' = 'významný zdroj (simulace)';
update public.sim_products set data = data || '{"velicina": "Krevní tlak"}' where id = 'p-tonometr' and not data ? 'velicina';
update public.sim_products set data = data || '{"sit": true, "kriticnost": "Vysoká"}' where id = 'p-infuzni-pumpa' and not data ? 'sit';

insert into public.sim_subjects(id, type, name, data) values
  ('s-zp-sever', 'pojistovna', 'Zdravotní pojišťovna Sever (simulace)', '{"kod": "SIM-901", "usazeni": "ČR"}'),
  ('s-zp-oborova', 'pojistovna', 'Oborová pojišťovna Rovina (simulace)', '{"kod": "SIM-902", "usazeni": "ČR"}'),
  ('s-zubni-rovina', 'poskytovatel', 'Zubní ordinace Rovina', '{"adresa": "Rovina (fiktivní)", "usazeni": "ČR", "druh": "Zubní ordinace", "zrizovatel": "Soukromý",
    "pece": [{"obor": "Zubní lékařství", "forma": "Ambulantní péče", "druh": "Primární ambulantní péče"}],
    "izz_prac": true, "ro_rezim": "Registrant", "ro_osoba": "Osoba zajišťující radiační ochranu registranta"}'),
  ('s-rtgtest', 'hodnoceni_izz', 'RadioTest s.r.o. (simulace)', '{"adresa": "Bor (fiktivní)", "usazeni": "ČR", "povoleni": "SIM-SUJB-HV-0042", "rozsah": ["Přejímací zkouška", "Zkouška dlouhodobé stability"]}')
on conflict (id) do nothing;

-- servis: oprávnění k výrobci (všechny nebo vybrané výrobky)
update public.sim_relations set target_kind = 'subject', target_id = 's-medivia', data = data || '{"vyrobky": ["v-infusim-p3"]}'
  where kind = 'servisuje' and target_kind = 'model' and target_id = 'v-infusim-p3' and subject_id = 's-servisplus';
insert into public.sim_relations(subject_id, kind, target_kind, target_id, data)
select * from (values
  ('s-lipovec', 'pojistovna', 'subject', 's-zp-sever', '{"od": "2015-01-01", "obory": ["Vnitřní lékařství", "Anesteziologie a intenzivní medicína", "Radiologie a zobrazovací metody"]}'::jsonb),
  ('s-lipovec', 'pojistovna', 'subject', 's-zp-oborova', '{"od": "2018-01-01", "obory": ["Vnitřní lékařství"]}'::jsonb),
  ('s-bor', 'pojistovna', 'subject', 's-zp-sever', '{"od": "2016-01-01"}'::jsonb),
  ('s-rtgtest', 'hodnoti_izz', 'subject', 's-lipovec', '{"od": "2024-01-01", "cislo": "SIM-SML-RT-11"}'::jsonb)
) v(a, b, c, d, e)
where not exists (select 1 from public.sim_relations where kind in ('pojistovna', 'hodnoti_izz'));
