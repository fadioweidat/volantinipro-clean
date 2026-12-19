import React from "react";
import { C, F } from "../../../../lib/constants.js";
import { formatIntegerIT, formatNumber, formatRadiusLabel } from "../../../../lib/utils/format.js";
import { InteractiveRadiusSlider } from "../../../../components/InteractiveRadiusSlider.jsx";
import { Step1Icon } from "../../../../components/Step1Icon.jsx";
import { applyConfiguratorServiceChange } from "../../../../lib/configuratorServiceTransition.js";
import { getServiceAccent } from "../../../../lib/services/service-config.js";
import { detectSearchIntent, ADDRESS_INTENT_RE, isGeocoderResultInMilanoComune, looksLikeAddressResult, matchesRequestedCivic, requestedCivicNumber, logAddressVsMunicipalityDebug, normalizeMunicipalityName, isNilLikePlaceType } from "../../../../lib/step2/addressIntent.js";
import { S2_RADII } from "../../../../lib/step2/s2Constants.js";
import { STORE_NAME_MAX_LENGTH } from "../../../../lib/step2/campaignZonesModel.js";

export function Step2TerritoryControlsPanel({ simplifiedMilano = false, activeAreaTab, activeZoneId, addressFullCoverageConfirmed, addressIntentInMilano, addressSearchError, apiLoading, appendMunicipalityToActiveZone, campaignZones, capSearchLoading, capSuggestions, city, clearGeocodeSuggestions, col, data, dropOpen, duplicateComuneNotice, geocodeSuggestions, getCampaignZoneLabel, handleAddZone, renamePointOfSale, deletePointOfSale, handleCapSelect, hasSearchPoint, hasUnconfirmedAddressPoint, hiddenBoundaries, isAdminView, isBusinessStep2, isMobile, isMovementStep2, isNilAnalysis, isRadiusMode, municipalityBoundary, nilManualMode, onBack, pendingAddMunicipality, pill, radiusAdvisoryData, radiusKm, recommendedRadiusForSlider, removeMunicipalityFromActiveZone, resetActiveZone, resolveMilanoCity, search, searchedLocation, searchMode, searchNominatimOnSubmit, selectAddressPointInMilano, selectCampaignZone, selectMilanoAsNil, selectMunicipalityAsRadiusCenter, selectOperationalPoint, selectPrimaryMunicipality, selectedCaps, selectedComuni, selectedSearchPoint, setAddressFullCoverageConfirmed, setAddressSearchError, setCapDataMap, setCity, setCoverageDecision, setCoverageStrategy, setData, setDismissedAdvisoryRadius, setDropOpen, setHiddenBoundaries, setPartialCoverageConfirmed, setPendingAddMunicipality, setSearch, setSelected, setSelectedCaps, setSelectedComuni, setSelectedSearchPoint, sharedCoveragePctText, startManualPinSelection, svcType, switchToCapMode, switchToComuneMode, switchToRadiusMode, updateActiveRadius, zonesInRadius }) {
  // Opzione A (decisione Fadi 2026-11-22): con un comune gia' selezionato,
  // scegliere un altro comune dalla barra in alto non lo sostituisce piu' in
  // silenzio: si chiede "Aggiungi" (scelta proposta) o "Sostituisci".
  const [municipalityChoice, setMunicipalityChoice] = React.useState(null);
  const municipalityKey = m => {
    const name = normalizeMunicipalityName(m?.comune || m?.name || m?.label).toLowerCase();
    const prov = String(m?.provincia || m?.prov || "").trim().toUpperCase();
    return { name, prov };
  };
  const isSameMunicipality = (a, b) => {
    const ka = municipalityKey(a), kb = municipalityKey(b);
    return Boolean(ka.name) && ka.name === kb.name && (!ka.prov || !kb.prov || ka.prov === kb.prov);
  };
  // All'apertura dallo Step 1 / da URL la lista puo' essere vuota con il solo
  // comune principale in `city`: conta anche quello.
  const currentMunicipalities = Array.isArray(selectedComuni) && selectedComuni.filter(Boolean).length > 0 ? selectedComuni.filter(Boolean) : (city ? [city] : []);
  const chooseMunicipalityFromSearch = c => {
    const current = currentMunicipalities;
    if (searchMode === "municipality" && current.length > 0 && !current.some(m => isSameMunicipality(m, c))) {
      setMunicipalityChoice(c);
      setDropOpen(false);
      return;
    }
    setMunicipalityChoice(null);
    selectPrimaryMunicipality(c);
    setSelectedSearchPoint(null);
  };
  const municipalityChoiceName = municipalityChoice ? (municipalityChoice.comune || municipalityChoice.name || municipalityChoice.label) : "";
  const currentMunicipalitiesLabel = currentMunicipalities.map(m => m?.comune || m?.name || m?.label).filter(Boolean).join(", ");
  return (
    <>
      {/* Section */}
            <div style={{
              display: "flex",
              alignItems: "center",
              gap: 16,
              marginBottom: 14,
              flexWrap: "wrap"
            }}>
              <button type="button" onClick={onBack} aria-label="Torna allo Step 1" style={{
                minHeight: 38,
                padding: "0 14px",
                borderRadius: 10,
                border: "1px solid rgba(255,255,255,.18)",
                background: "rgba(255,255,255,.06)",
                color: C.white,
                fontFamily: F.sans,
                fontSize: 13,
                fontWeight: 800,
                cursor: "pointer",
                flexShrink: 0
              }}>
                ← Torna allo Step 1
              </button>

              {/* Titolo — su mobile stretto (395px) il testo del titolo (senza
                  vincolo di larghezza) restava piu' largo del viewport e
                  traboccava invece di andare a capo: maxWidth:100% permette al
                  wrapping naturale del testo di funzionare entro il contenitore. */}
              <div style={{
                flexShrink: 1,
                minWidth: 0,
                maxWidth: "100%"
              }}>
                <div style={{
                  fontFamily: F.serif,
                  fontSize: 22,
                  color: C.white,
                  letterSpacing: "-.5px",
                  maxWidth: "100%"
                }}>{isBusinessStep2 ? "Seleziona le attività e le aziende da raggiungere" : "Scegli la zona di distribuzione"}</div>
                <div style={{
                  fontFamily: F.sans,
                  fontSize: 13,
                  color: "rgba(255,255,255,.55)",
                  marginTop: 4
                }}>{isBusinessStep2 ? "Definisci l’area, verifica le attività reali disponibili e costruisci il piano di visita Business." : simplifiedMilano ? "Hai scelto Milano. Ora scegli uno o più quartieri oppure un raggio." : "Cerca un comune o CAP, scegli il raggio e verifica la copertura stimata dei tuoi volantini."}</div>
              </div>

              <div style={{
                width: 1,
                height: 28,
                background: "rgba(255,255,255,.1)",
                flexShrink: 0
              }} />

              {/* SERVICE PILLS - cambiano il servizio */}
              <div style={{
                display: "flex",
                gap: 6,
                flexWrap: "wrap"
              }}>
                {[{
                  id: "d2d",
                  icon: " ",
                  l: "Door to Door"
                }, {
                  id: "h2h",
                  icon: "",
                  l: "Hand to Hand"
                }, {
                  id: "b2b",
                  icon: "",
                  l: "Business"
                }].map(({
                  id,
                  icon,
                  l
                }) => <button key={id} onClick={() => setData(d => applyConfiguratorServiceChange(d, id))} style={pill(svcType === id, getServiceAccent(id))}>
                    {icon} {l}
                  </button>)}
              </div>

              {/* VIEW PILLS (Distribuzione/Heatmap/Demografia) rimossi: erano
                  controlli dei layer MAPPA in vista tecnica, ma in 📊 Analisi
                  Avanzata la mappa non viene più mostrata (è un report dati, non
                  una vista GIS) — sarebbero rimasti comandi senza effetto. */}

            </div>

            {/* Section */}
            <div style={{
              display: "flex",
              gap: 10,
              marginBottom: 12,
              alignItems: "flex-start",
              flexWrap: "wrap"
            }}>
              {/* Search */}
              <div style={{
                position: "relative",
                flex: simplifiedMilano ? "1 1 340px" : "0 0 340px"
              }}>
                <div style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 0,
                  padding: 0,
                  borderRadius: 10,
                  background: "rgba(255,255,255,.07)",
                  border: "1px solid rgba(255,255,255,.12)",
                  overflow: "hidden"
                }}>
                  {!simplifiedMilano && <div style={{
                    display: "flex",
                    background: "rgba(255,255,255,.03)",
                    borderRight: "1px solid rgba(255,255,255,.12)"
                  }}>
                    <button onClick={switchToComuneMode} style={{
                      padding: "9px 10px",
                      background: activeAreaTab === "comune" ? col : "transparent",
                      border: "none",
                      color: C.white,
                      fontFamily: F.sans,
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: "pointer",
                      transition: "all.2s"
                    }}>Comune</button>
                    <button onClick={switchToRadiusMode} style={{
                      padding: "9px 10px",
                      background: activeAreaTab === "raggio" ? col : "transparent",
                      border: "none",
                      color: C.white,
                      fontFamily: F.sans,
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: "pointer",
                      transition: "all.2s"
                    }}>Raggio</button>
                    <button onClick={switchToCapMode} style={{
                      padding: "9px 10px",
                      background: activeAreaTab === "cap" ? col : "transparent",
                      border: "none",
                      color: C.white,
                      fontFamily: F.sans,
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: "pointer",
                      transition: "all.2s"
                    }}>CAP</button>
                  </div>}
                  <div style={{
                    flex: 1,
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "0 12px"
                  }}>
                    <span style={{
                      fontSize: 13
                    }}>{searchMode === "cap" ? "" : ""} </span>
                    <input
                      id="step2-search-input"
                      name="step2_search_input"
                      value={search}
                      onChange={e => {
                        setSearch(e.target.value);
                        clearGeocodeSuggestions?.();
                        setDropOpen(true);
                        setAddressSearchError("");
                      }}
                      onFocus={() => setDropOpen(true)}
                      onKeyDown={e => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          if (searchMode === "cap") {
                            const trimmed = (search || "").trim();
                            const capMatch = trimmed.match(/\b(2\d{4}|\d{5})\b/);
                            if (capMatch) {
                              const postalCode = capMatch[0];
                              const found = capSuggestions.find(c => c.postalCode === postalCode);
                              if (found) {
                                handleCapSelect(found);
                              } else {
                                handleCapSelect({
                                  id: postalCode,
                                  postalCode: postalCode,
                                  name: `CAP ${postalCode}`
                                });
                              }
                            } else if (capSuggestions.length > 0) {
                              handleCapSelect(capSuggestions[0]);
                            }
                            return;
                          }
                          const sIntent = detectSearchIntent(search);
                          if (sIntent.intent === "address" && sIntent.parentComune === "Milano") {
                            const topValid = geocodeSuggestions.find(c => {
                              const textLooksLikeAddr = ADDRESS_INTENT_RE.test(c?.name || c?.label || "");
                              const inMil = isGeocoderResultInMilanoComune(c);
                              const hasCoords = Number.isFinite(Number(c?.lat)) && Number.isFinite(Number(c?.lng));
                              return (looksLikeAddressResult(c) || textLooksLikeAddr) && inMil && hasCoords && matchesRequestedCivic(search, c);
                            });
                            if (topValid) {
                              selectAddressPointInMilano(topValid.name, topValid);
                            } else {
                              setAddressSearchError("Nessun indirizzo con civico esatto trovato. Premi Invio per una ricerca puntuale OpenStreetMap oppure scegli un punto sulla mappa.");
                              setSelectedSearchPoint(null);
                              setDropOpen(true);
                              searchNominatimOnSubmit?.(search);
                              logAddressVsMunicipalityDebug(search, city, city, null, true, "invalid_milano_address_blocked_auto_select", search, "unknown", null);
                              if (import.meta.env.DEV) {
                                console.log("[STEP2_ADDRESS_VALIDATION]", {
                                  inputValue: search,
                                  searchIntent: sIntent,
                                  rawResultsCount: geocodeSuggestions.length,
                                  validMilanoAddressResultsCount: 0,
                                  rejectedResults: geocodeSuggestions.map(r => ({
                                    name: r.name,
                                    fullName: r.fullName,
                                    type: r.placeType || r.type,
                                    lat: r.lat,
                                    lng: r.lng,
                                    reason: !Number.isFinite(Number(r.lat)) || !Number.isFinite(Number(r.lng)) ? "invalid_coordinates" : "not_valid_milano_address"
                                  })),
                                  selectedSearchPoint: null,
                                  addressSearchError: "Indirizzo non trovato a Milano. Controlla il nome della via oppure scegli un punto sulla mappa."
                                });
                              }
                            }
                          }
                        }
                      }}
                      aria-label={searchMode === "address" ? "Indirizzo o comune del punto vendita attivo" : "Cerca comune o CAP"}
                      placeholder={simplifiedMilano ? "Cerca un indirizzo o un altro comune" : searchMode === "cap" ? "Inserisci CAP (es. 20121)..." : searchMode === "municipality" ? pendingAddMunicipality ? "Aggiungi comune (es. Meda, Cesano...)" : "Cerca comune" : "Cerca indirizzo o comune (es. Viale Certosa 333, Milano)"} style={{
                      flex: 1,
                      background: "transparent",
                      border: "none",
                      color: C.white,
                      fontFamily: F.sans,
                      fontSize: 13,
                      height: 38
                    }} />
                    {searchMode !== "cap" && search.trim().length >= 2 && (geocodeSuggestions.length === 0 || (requestedCivicNumber(search) && !geocodeSuggestions.some(c => matchesRequestedCivic(search, c) && (detectSearchIntent(search).parentComune !== "Milano" || isGeocoderResultInMilanoComune(c))))) && <button type="button" onClick={() => searchNominatimOnSubmit?.(search)} title="Ricerca puntuale solo su richiesta" style={{ background: "rgba(56,189,248,.15)", color: "#7DD3FC", border: "1px solid rgba(56,189,248,.35)", borderRadius: 7, padding: "6px 9px", cursor: "pointer", fontSize: 11, whiteSpace: "nowrap" }}>Cerca</button>}
                    {search && <button onClick={() => {
                      setSearch("");
                      setDropOpen(false);
                    }} style={{
                      background: "none",
                      border: "none",
                      color: "rgba(255,255,255,.4)",
                      cursor: "pointer",
                      fontSize: 16
                    }}>-</button>}
                  </div>
                </div>
                {duplicateComuneNotice && <div style={{
                  marginTop: 6,
                  padding: "6px 10px",
                  borderRadius: 8,
                  background: "rgba(251,191,36,.1)",
                  border: "1px solid rgba(251,191,36,.3)",
                  fontFamily: F.sans,
                  fontSize: 11,
                  color: "#FBBF24"
                }}>
                    {duplicateComuneNotice}
                  </div>}
                {municipalityChoice && <div data-testid="municipality-choice" role="group" aria-label="Aggiungi o sostituisci comune" style={{
                  marginTop: 6,
                  padding: "10px 12px",
                  borderRadius: 10,
                  background: "rgba(56,189,248,.08)",
                  border: "1px solid rgba(56,189,248,.35)",
                  fontFamily: F.sans,
                  fontSize: 12,
                  color: C.white
                }}>
                    <div style={{ marginBottom: 8, lineHeight: 1.45 }}>
                      Hai già selezionato <b>{currentMunicipalitiesLabel}</b>. Cosa vuoi fare con <b>{municipalityChoiceName}</b>?
                    </div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <button type="button" data-testid="municipality-choice-add" autoFocus onClick={() => {
                        const c = municipalityChoice;
                        setMunicipalityChoice(null);
                        appendMunicipalityToActiveZone(c);
                      }} style={{ minHeight: 36, padding: "0 12px", borderRadius: 8, border: "none", background: col, color: "#0B1220", fontFamily: F.sans, fontSize: 12, fontWeight: 900, cursor: "pointer" }}>
                        Aggiungi {municipalityChoiceName}
                      </button>
                      <button type="button" data-testid="municipality-choice-replace" onClick={() => {
                        const c = municipalityChoice;
                        setMunicipalityChoice(null);
                        selectPrimaryMunicipality(c);
                        setSelectedSearchPoint(null);
                      }} style={{ minHeight: 36, padding: "0 12px", borderRadius: 8, border: "1px solid rgba(255,255,255,.3)", background: "transparent", color: C.white, fontFamily: F.sans, fontSize: 12, fontWeight: 800, cursor: "pointer" }}>
                        Sostituisci {currentMunicipalitiesLabel}
                      </button>
                      <button type="button" data-testid="municipality-choice-cancel" onClick={() => setMunicipalityChoice(null)} style={{ minHeight: 36, padding: "0 10px", borderRadius: 8, border: "none", background: "transparent", color: "rgba(255,255,255,.6)", fontFamily: F.sans, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
                        Annulla
                      </button>
                    </div>
                  </div>}
                {dropOpen && search.length > 0 && <div style={{
                  position: "static",
                  marginTop: 4,
                  background: "#1a2a40",
                  border: "1px solid rgba(255,255,255,.1)",
                  borderRadius: 10,
                  zIndex: 80,
                  overflowY: "auto",
                  overflowX: "hidden",
                  maxHeight: 260,
                  boxShadow: "0 14px 36px rgba(0,0,0,.55)"
                }}>
                    {searchMode !== "cap" ? (() => {
                    if (geocodeSuggestions.length === 0 && search.length >= 2) {
                      return <div style={{
                        padding: "9px 14px",
                        fontFamily: F.sans,
                        fontSize: 12,
                        color: "rgba(255,255,255,.35)"
                      }}>{addressSearchError || "Nessun risultato Mapbox. Premi Cerca per una ricerca puntuale OpenStreetMap."}</div>;
                    }
                    const searchIntent = detectSearchIntent(search);
                    const addressIntentInMilano = searchIntent.intent === "address" && searchIntent.parentComune === "Milano";
                    // A8 (c056572): con un numero civico richiesto la ricerca resta
                    // sull'indirizzo, non su Municipio/NIL/comune intero.
                    const civicRequest = Boolean(requestedCivicNumber(search));
                    // Nasconde solo Municipi/NIL/comuni; gli indirizzi non
                    // corrispondenti restano visibili con l'avviso.
                    const isHiddenForCivic = c => civicRequest && !matchesRequestedCivic(search, c)
                      && (isNilLikePlaceType(c?.placeType) || (!looksLikeAddressResult(c) && !ADDRESS_INTENT_RE.test(c?.name || c?.label || "")));
                    // Ordine (§ticket): indirizzi/punti → Milano → altri comuni
                    // (solo come alternativa esplicita, mai scelta principale).
                    const rankSuggestion = s => {
                      if (!addressIntentInMilano) return 1;
                      if (looksLikeAddressResult(s)) return 0;
                      if (normalizeMunicipalityName(s.label || s.name) === "milano") return 1;
                      return 2;
                    };
                    const validMilanoAddresses = geocodeSuggestions.filter(c => {
                      const textLooksLikeAddr = ADDRESS_INTENT_RE.test(c?.name || c?.label || "");
                      const inMil = isGeocoderResultInMilanoComune(c);
                      const hasCoords = Number.isFinite(Number(c?.lat)) && Number.isFinite(Number(c?.lng));
                      return (looksLikeAddressResult(c) || textLooksLikeAddr) && inMil && hasCoords && matchesRequestedCivic(search, c);
                    });
                    const hasValidMilanoAddress = validMilanoAddresses.length > 0;
                    const orderedSuggestions = addressIntentInMilano ? [...geocodeSuggestions].sort((a, b) => rankSuggestion(a) - rankSuggestion(b)) : geocodeSuggestions;
                    return <>
                      {addressIntentInMilano && !hasValidMilanoAddress && <div style={{
                        padding: "12px 14px",
                        borderBottom: "1px solid rgba(255,255,255,.08)",
                        background: "rgba(251,191,36,.08)",
                        fontFamily: F.sans
                      }}>
                          <div style={{
                          fontSize: 12,
                          fontWeight: 700,
                          color: "#FBBF24",
                          marginBottom: 8
                        }}>
                            {addressSearchError || "Nessun civico esatto trovato a Milano. Premi Cerca per la ricerca puntuale."}
                          </div>
                          <div style={{
                          display: "flex",
                          gap: 8,
                          flexWrap: "wrap"
                        }}>
                            {!civicRequest && <button onClick={() => {
                            resolveMilanoCity().then(milano => {
                              if (milano) {
                                setCity(milano);
                                setSelectedComuni([milano]);
                                setSearch("Milano");
                                setDropOpen(false);
                                setSelected([]);
                                setCoverageDecision(null);
                                setCoverageStrategy(null);
                                setPartialCoverageConfirmed(false);
                                setAddressFullCoverageConfirmed(true);
                                setAddressSearchError("");
                                setSelectedSearchPoint(null);
                              }
                            });
                          }} style={{
                            padding: "6px 12px",
                            borderRadius: 7,
                            border: "1px solid rgba(255,255,255,.2)",
                            background: "rgba(255,255,255,.1)",
                            color: C.white,
                            fontFamily: F.sans,
                            fontSize: 11,
                            fontWeight: 700,
                            cursor: "pointer"
                          }}>
                              Usa Milano comune completo
                            </button>}
                            <button onClick={() => {
                            startManualPinSelection();
                          }} style={{
                            padding: "6px 12px",
                            borderRadius: 7,
                            border: "1px solid rgba(59,130,246,.4)",
                            background: "rgba(59,130,246,.15)",
                            color: "#60A5FA",
                            fontFamily: F.sans,
                            fontSize: 11,
                            fontWeight: 700,
                            cursor: "pointer"
                          }}>
                              Scegli punto manuale sulla mappa
                            </button>
                          </div>
                        </div>}
                      {orderedSuggestions.map(c => {
                        // Intent indirizzo-in-Milano: righe indirizzo/POI cliccabili
                        // come PUNTO dentro Milano; i comuni fuzzy (Cormano, Como)
                        // restano solo alternative esplicite, mai auto-selezione.
                        // Check robusto: looksLikeAddressResult (placeType) OPPURE
                        // il testo del suggerimento contiene un odonimo (via/corso/
                        // piazza…) — il geocoder potrebbe taggare l'indirizzo come
                        // poi/place/locality anziché address, ma se il nome contiene
                        // un odonimo È un indirizzo a prescindere dal tag.
                        const textLooksLikeAddress = ADDRESS_INTENT_RE.test(c?.name || c?.label || "");
                        const hasPointCoordinates = Number.isFinite(Number(c?.lat)) && Number.isFinite(Number(c?.lng));
                        const isOperationalPointResult = searchMode === "address" && isMovementStep2 && hasPointCoordinates && c?.placeType !== "place";
                        // A8: un civico richiesto non viene sostituito da un
                        // Municipio/NIL/comune solo perche' il geocoder lo propone.
                        // Gli indirizzi non corrispondenti restano visibili con l'avviso.
                        if (isHiddenForCivic(c)) return null;
                        if (isOperationalPointResult) {
                          return <div key={c.id} onClick={() => selectOperationalPoint(c.label || c.name, c)} style={{
                            padding: "9px 14px",
                            cursor: "pointer",
                            fontFamily: F.sans,
                            fontSize: 13,
                            color: C.white,
                            borderBottom: "1px solid rgba(255,255,255,.05)"
                          }} onMouseEnter={e => e.currentTarget.style.background = "rgba(34, 197, 94,.12)"} onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
                              <Step1Icon name="pin" size={12} style={{
                              verticalAlign: -1,
                              marginRight: 4
                            }} />{c.label || c.name} <span style={{
                              fontSize: 10,
                              color: "rgba(255,255,255,.45)",
                              marginLeft: 6
                            }}>punto operativo</span>
                            </div>;
                        }
                        if (addressIntentInMilano && (looksLikeAddressResult(c) || textLooksLikeAddress)) {
                          const inMilano = isGeocoderResultInMilanoComune(c);
                          if (!inMilano) return null;
                          if (!matchesRequestedCivic(search, c)) return <div key={c.id} style={{ padding: '9px 14px', color: '#FBBF24', fontSize: 11 }}>Risultato non corrispondente al civico cercato: {c.name}. Non selezionabile come indirizzo preciso.</div>;
                          return <div key={c.id} onClick={() => selectAddressPointInMilano(c.name, c)} style={{
                            padding: "9px 14px",
                            cursor: "pointer",
                            fontFamily: F.sans,
                            fontSize: 13,
                            color: C.white,
                            borderBottom: "1px solid rgba(255,255,255,.05)"
                          }} onMouseEnter={e => e.currentTarget.style.background = "rgba(34, 197, 94,.12)"} onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
                              <Step1Icon name="pin" size={12} style={{
                              verticalAlign: -1,
                              marginRight: 4
                            }} />{c.name} <span style={{
                              fontSize: 10,
                              color: "rgba(255,255,255,.45)",
                              marginLeft: 6
                            }}>indirizzo/punto · Milano</span>
                            </div>;
                        }
                        if (addressIntentInMilano && !isNilLikePlaceType(c.placeType) && normalizeMunicipalityName(c.label || c.name) !== "milano") {
                          if (requestedCivicNumber(search)) return <div key={c.id} style={{ padding: '9px 14px', color: '#FBBF24', fontSize: 11 }}>{c.label || c.name}: zona generica, non è il civico {requestedCivicNumber(search)}. Seleziona un indirizzo esatto o il punto manuale sulla mappa.</div>;
                          // §5: comune diverso da Milano con intent indirizzo — non
                          // è la scelta principale; selezione solo esplicita.
                          return <div key={c.id} style={{
                            padding: "8px 14px",
                            borderBottom: "1px solid rgba(255,255,255,.05)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 8
                          }}>
                              <span style={{
                              fontFamily: F.sans,
                              fontSize: 11,
                              color: "rgba(255,255,255,.45)"
                            }}>
                                {c.label || c.name} <span style={{
                                color: "#FBBF24"
                              }}>— Risultato fuori Milano — seleziona comunque</span>
                              </span>
                              <button onClick={() => {
                              setAddressSearchError("");
                              logAddressVsMunicipalityDebug(search, city, c, null, false, "explicit_override_municipality", c.label || c.name, "municipality_explicit", c.label || c.name);
                              if (import.meta.env.DEV) console.log("[STEP2_SEARCH_SELECTION_DEBUG]", {
                                inputValue: search,
                                detectedSearchIntent: "address",
                                selectedResultName: c.label || c.name,
                                selectedResultType: "municipality_explicit",
                                parentComune: "Milano",
                                selectedComune: c.label || c.name,
                                selectedAddressPoint: null,
                                radiusCenterSource: "municipality",
                                blockedReason: "explicit_override"
                              });
                              if (pendingAddMunicipality) {
                                appendMunicipalityToActiveZone(c);
                              } else if (searchMode === "address") {
                                selectMunicipalityAsRadiusCenter(c);
                              } else {
                                chooseMunicipalityFromSearch(c);
                              }
                            }} style={{
                              padding: "4px 9px",
                              borderRadius: 6,
                              border: "1px solid rgba(255,255,255,.15)",
                              background: "rgba(255,255,255,.05)",
                              color: "rgba(255,255,255,.6)",
                              fontFamily: F.sans,
                              fontSize: 10,
                              fontWeight: 800,
                              cursor: "pointer",
                              whiteSpace: "nowrap"
                            }}>
                                Seleziona comunque
                              </button>
                            </div>;
                        }

                        const isMilanoArea = isGeocoderResultInMilanoComune(c) || normalizeMunicipalityName(c.comune || c.name || "") === "milano";
                        const isMilanNilCandidate = isMilanoArea && isNilLikePlaceType(c.placeType) && normalizeMunicipalityName(c.displayName || c.label || c.name) !== "milano";

                        if (isMilanNilCandidate) {
                          const nilName = c.localita || c.label || c.name;
                          return <div key={c.id} style={{
                            padding: "10px 14px",
                            borderBottom: "1px solid rgba(255,255,255,.05)",
                            background: "rgba(251,191,36,.05)"
                          }}>
                              <div style={{
                                fontFamily: F.sans,
                                fontSize: 13,
                                color: C.white,
                                marginBottom: 3
                              }}>{c.displayName || nilName}</div>
                              <div style={{
                                fontFamily: F.sans,
                                fontSize: 11,
                                color: "#FBBF24",
                                marginBottom: 6
                              }}>
                                  Zona / quartiere di Milano
                              </div>
                              <button onClick={() => {
                                selectMilanoAsNil(nilName, {
                                  lat: c.lat,
                                  lng: c.lng
                                });
                              }} style={{
                                padding: "5px 10px",
                                borderRadius: 7,
                                border: "1px solid rgba(34,197,94,.4)",
                                background: "rgba(34,197,94,.14)",
                                color: "#22C55E",
                                fontFamily: F.sans,
                                fontSize: 11,
                                fontWeight: 800,
                                cursor: "pointer"
                              }}>
                                    Seleziona {nilName} come NIL
                              </button>
                            </div>;
                        }

                        const displayTitle = c.displayName || c.label || c.name;
                        const isSubLocalityType = c.type === "frazione" || c.type === "localita" || c.type === "quartiere" || Boolean(c.localita);
                        const badgeTypeLabel = c.type === "frazione" ? "frazione" : c.type === "quartiere" ? "quartiere" : c.type === "localita" ? "località" : (c.placeType === "place" || c.type === "comune") ? "comune" : c.type;

                        return <div key={c.id} onClick={() => {
                          if (searchMode === "municipality" && pendingAddMunicipality) {
                            appendMunicipalityToActiveZone(c);
                          } else if (searchMode === "address") {
                            setAddressSearchError("");
                            logAddressVsMunicipalityDebug(search, city, c, null, false, "explicit_radius_municipality_selection", displayTitle, c.placeType || "municipality", c.comune || c.label || c.name);
                            selectMunicipalityAsRadiusCenter(c);
                            setSelectedSearchPoint(null);
                            if (import.meta.env.DEV) {
                              console.log("[STEP2_SEARCH_SELECTION_DEBUG]", {
                                inputValue: search,
                                detectedSearchIntent: detectSearchIntent(search).intent,
                                selectedResultName: displayTitle,
                                selectedResultType: c.placeType || "municipality",
                                parentComune: c.comune || null,
                                selectedComune: c.comune || c.label || c.name,
                                selectedAddressPoint: null,
                                radiusCenterSource: "municipality_radius_center",
                                blockedReason: null
                              });
                            }
                          } else {
                            setAddressSearchError("");
                            logAddressVsMunicipalityDebug(search, city, c, null, false, "explicit_municipality_selection", displayTitle, c.placeType || "municipality", c.comune || c.label || c.name);
                            chooseMunicipalityFromSearch(c);
                            if (import.meta.env.DEV) {
                              console.log("[STEP2_SEARCH_SELECTION_DEBUG]", {
                                inputValue: search,
                                detectedSearchIntent: detectSearchIntent(search).intent,
                                selectedResultName: displayTitle,
                                selectedResultType: c.placeType || "municipality",
                                parentComune: c.comune || null,
                                selectedComune: c.comune || c.label || c.name,
                                selectedAddressPoint: null,
                                radiusCenterSource: "municipality",
                                blockedReason: null
                              });
                            }
                          }
                        }} style={{
                          padding: "9px 14px",
                          cursor: "pointer",
                          fontFamily: F.sans,
                          fontSize: 13,
                          color: C.white,
                          borderBottom: "1px solid rgba(255,255,255,.05)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 8
                        }} onMouseEnter={e => e.currentTarget.style.background = "rgba(34, 197, 94,.12)"} onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
                           <div>
                             <span>{displayTitle}</span>
                           </div>
                           {isSubLocalityType && <span style={{
                             fontSize: 10,
                             padding: "2px 6px",
                             borderRadius: 4,
                             background: "rgba(59, 130, 246, 0.18)",
                             color: "#93C5FD",
                             fontWeight: 700,
                             textTransform: "uppercase",
                             letterSpacing: "0.04em",
                             whiteSpace: "nowrap"
                           }}>
                             {badgeTypeLabel}
                           </span>}
                        </div>;
                      })}
                      {civicRequest && !addressIntentInMilano && orderedSuggestions.length > 0 && orderedSuggestions.every(isHiddenForCivic) && <div style={{
                        padding: "9px 14px",
                        fontFamily: F.sans,
                        fontSize: 12,
                        color: "#FBBF24"
                      }}>Civico non trovato. Controlla il numero o scegli il punto sulla mappa.</div>}
                      </>;
                  })() : capSearchLoading ? <div style={{
                    padding: "9px 14px",
                    fontFamily: F.sans,
                    fontSize: 12,
                    color: "rgba(255,255,255,.35)"
                  }}>Ricerca CAP in corso––</div> : capSuggestions.length === 0 && search.length >= 2 ? <div style={{
                    padding: "9px 14px",
                    fontFamily: F.sans,
                    fontSize: 12,
                    color: "rgba(255,255,255,.35)"
                  }}>Nessun CAP trovato</div> : capSuggestions.map(c => <div key={c.id} onClick={() => handleCapSelect(c)} style={{
                    padding: "9px 14px",
                    cursor: "pointer",
                    fontFamily: F.sans,
                    fontSize: 13,
                    color: C.white,
                    borderBottom: "1px solid rgba(255,255,255,.05)"
                  }} onMouseEnter={e => e.currentTarget.style.background = "rgba(34, 197, 94,.12)"} onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
                           {c.name}
                        </div>)}
                  </div>}
              </div>

              {/* Comune selezionato badge / lista — in modalità comune */}
              {searchMode === "municipality" && (selectedComuni.length > 0 || city) && <div style={{
                display: "flex",
                flexDirection: "column",
                gap: 8,
                width: "100%",
                marginBottom: 4
              }}>
                  {selectedComuni.length > 1 && <div style={{
                  fontFamily: F.sans,
                  fontSize: 11,
                  fontWeight: 800,
                  color: "rgba(255,255,255,.7)",
                  textTransform: "uppercase",
                  letterSpacing: ".04em"
                }}>
                      Territorio selezionato
                    </div>}
                  <div style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  flexWrap: "wrap"
                }}>
                    <span style={{
                    fontFamily: F.sans,
                    fontSize: 11,
                    color: "rgba(255,255,255,.55)"
                  }}>
                      {isMovementStep2 ? selectedComuni.length > 1 ? `${selectedComuni.length} zone operative:` : 'Zona operativa:' : isBusinessStep2 ? selectedComuni.length > 1 ? `${selectedComuni.length} cluster attività:` : 'Cluster attività:' : selectedComuni.length > 1 ? `${selectedComuni.length} Comuni selezionati:` : 'Comune selezionato:'}
                    </span>
                    {(selectedComuni.length > 0 ? selectedComuni : [city]).filter(Boolean).map((c, idx) => {
                    const normName = normalizeMunicipalityName(c.label || c.name);
                    const zoneData = (zonesInRadius || []).find(z => normalizeMunicipalityName(z.name) === normName);
                    const fam = zoneData?.families || zoneData?.householdsTotal || 0;
                    const pop = zoneData?.pop || zoneData?.population || zoneData?.populationTotal || 0;
                    const rec = zoneData?.flyersMin || zoneData?.recommendedFlyers || 0;
                    const cov = zoneData?.coverage || 100;
                    // In analisi NIL (Milano), z.coverage è il peso della singola
                    // zona NIL sul totale comune (es. 1%) — NON una copertura
                    // geografica parziale del confine. Usarlo qui creerebbe un
                    // falso badge "Parziale (1%)" fuori contesto: il badge resta
                    // sul solo stato di caricamento del confine.
                    const isPart = !isNilAnalysis && cov < 95;
                    const hasBound = municipalityBoundary && (Array.isArray(municipalityBoundary) ? municipalityBoundary.some(b => normalizeMunicipalityName(b.name) === normName) : true);
                    const isHidden = hiddenBoundaries.includes(normName);
                    return <div key={c.id || idx} style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "8px 12px",
                      borderRadius: 10,
                      background: isHidden ? "rgba(255,255,255,.03)" : "rgba(34,197,94,.09)",
                      border: isHidden ? "1px dashed rgba(255,255,255,.18)" : "1px solid rgba(34,197,94,.22)",
                      fontFamily: F.sans,
                      fontSize: 12,
                      flexWrap: "wrap",
                      opacity: isHidden ? 0.65 : 1,
                      transition: "all 0.2s ease"
                    }}>
                          <span style={{
                        color: isHidden ? "rgba(255,255,255,.6)" : "#22C55E",
                        fontWeight: 900
                      }}>✓ {c.label || c.name}</span>
                          {hasBound && <span style={{
                        color: isHidden ? "rgba(255,255,255,.45)" : "#22C55E",
                        fontSize: 10,
                        fontWeight: 800
                      }}>✓ confine</span>}
                          {fam > 0 && <span style={{
                        color: "rgba(255,255,255,.7)",
                        fontSize: 11
                      }}><b>{formatNumber(fam)}</b> fam.</span>}
                          {pop > 0 && <span style={{
                        color: "rgba(255,255,255,.6)",
                        fontSize: 11
                      }}>({formatNumber(pop)} ab.)</span>}
                          {rec > 0 && <span style={{
                        color: col,
                        fontSize: 11,
                        fontWeight: 700
                      }}>{formatNumber(rec)} vol.</span>}
                          <span style={{
                        fontSize: 10,
                        fontWeight: 700,
                        padding: "2px 6px",
                        borderRadius: 4,
                        background: isPart ? "rgba(234,179,8,.15)" : isHidden ? "rgba(255,255,255,.08)" : "rgba(34,197,94,.15)",
                        color: isPart ? "#FACC15" : isHidden ? "rgba(255,255,255,.6)" : "#22C55E",
                        border: `1px solid ${isPart ? "rgba(234,179,8,.3)" : isHidden ? "rgba(255,255,255,.15)" : "rgba(34,197,94,.3)"}`
                      }}>
                            {isPart ? `Parziale (${cov}%)` : "Confine OK/Caricato"}
                          </span>
                          {/* Toggle Visibilità Confine ON/OFF (Solo Visivo - NON RIMUOVI IL COMUNE NE' I KPI) */}
                          {hasBound && <button type="button" onClick={e => {
                        e.stopPropagation();
                        setHiddenBoundaries(prev => prev.includes(normName) ? prev.filter(n => n !== normName) : [...prev, normName]);
                      }} title={isHidden ? "Mostra confine sulla mappa (i KPI restano invariati)" : "Nascondi confine dalla mappa (solo visivo, i KPI restano invariati)"} style={{
                        background: isHidden ? "rgba(255,255,255,.08)" : "rgba(34,197,94,.18)",
                        border: `1px solid ${isHidden ? "rgba(255,255,255,.18)" : "rgba(34,197,94,.35)"}`,
                        borderRadius: 6,
                        color: isHidden ? "rgba(255,255,255,.6)" : "#22C55E",
                        cursor: "pointer",
                        padding: "3px 7px",
                        display: "flex",
                        alignItems: "center",
                        gap: 4,
                        fontSize: 11,
                        fontWeight: 700,
                        marginLeft: 4,
                        transition: "all 0.15s ease"
                      }}>
                              <span style={{
                          display: "inline-flex"
                        }}><Step1Icon name={isHidden ? "eyeOff" : "eye"} size={13} /></span>
                              <span>{isHidden ? "Confine OFF" : "Confine ON"}</span>
                            </button>}
                          <button onClick={e => {
                        e.stopPropagation();
                        removeMunicipalityFromActiveZone(normName);
                      }} title="Rimuovi comune dalla selezione (cambia i KPI)" style={{
                        background: "none",
                        border: "none",
                        color: "rgba(255,255,255,.5)",
                        cursor: "pointer",
                        fontSize: 14,
                        fontWeight: 800,
                        padding: "0 4px",
                        marginLeft: 2
                      }}>
                            ✕
                          </button>
                        </div>;
                  })}
                  </div>
                </div>}

              {/* Radius pills & info - in modalità raggio */}
              {!simplifiedMilano && activeAreaTab === "raggio" && <div style={{
                display: "flex",
                flexDirection: "column",
                gap: 8,
                width: "100%",
                marginBottom: 6
              }}>
                  {selectedComuni.length > 0 || city || searchedLocation ? <div style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  flexWrap: "wrap"
                }}>
                      <span style={{
                    fontFamily: F.sans,
                    fontSize: 11,
                    color: "rgba(255,255,255,.55)"
                  }}>Comune/punto di riferimento:</span>
                      <div style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 5,
                    padding: "6px 12px",
                    borderRadius: 8,
                    background: "rgba(255,255,255,.06)",
                    border: "1px solid rgba(255,255,255,.15)",
                    fontFamily: F.sans,
                    fontSize: 12,
                    fontWeight: 700,
                    color: C.white
                  }}>
                        <Step1Icon name="pin" size={12} /> {hasSearchPoint ? selectedSearchPoint.label : city?.label || city?.name || selectedComuni[0]?.label || selectedComuni[0]?.name || searchedLocation}
                      </div>
                      <div style={{
                    padding: "6px 12px",
                    borderRadius: 8,
                    background: "rgba(34,197,94,.12)",
                    border: "1px solid rgba(34,197,94,.3)",
                    fontFamily: F.sans,
                    fontSize: 12,
                    fontWeight: 700,
                    color: "#22C55E"
                  }}>
                        Raggio selezionato: {radiusKm < 1 ? `${radiusKm * 1000}m` : `${radiusKm}km`}
                      </div>
                      <div style={{
                    padding: "6px 12px",
                    borderRadius: 8,
                    background: "rgba(59,130,246,.12)",
                    border: "1px solid rgba(59,130,246,.3)",
                    fontFamily: F.sans,
                    fontSize: 12,
                    fontWeight: 700,
                    color: "#60A5FA"
                  }}>
                        Area operativa: raggio {radiusKm < 1 ? `${radiusKm * 1000}m` : `${radiusKm}km`} da {hasSearchPoint ? (selectedSearchPoint.label || "punto cercato").split(",")[0] : city?.label || city?.name ? `${city.label || city.name} centro` : searchedLocation || "centro selezionato"}
                      </div>
                    </div> : <div style={{
                  padding: "8px 12px",
                  borderRadius: 8,
                  background: "rgba(234,179,8,.12)",
                  border: "1px solid rgba(234,179,8,.3)",
                  fontFamily: F.sans,
                  fontSize: 12,
                  color: "#FACC15"
                }}>
                      Seleziona un comune o un punto di partenza per applicare il raggio.
                    </div>}
                  <div style={{
                  display: "flex",
                  width: "100%",
                  alignItems: "center",
                  marginTop: 8
                }}>
                    <InteractiveRadiusSlider value={radiusKm} options={S2_RADII} disabled={!city && selectedComuni.length === 0 && !searchedLocation || apiLoading} onCommit={updateActiveRadius} recommendedValue={recommendedRadiusForSlider} accent={col} />
                  </div>
                  <div style={{
                  fontFamily: F.sans,
                  fontSize: 11,
                  color: "rgba(255,255,255,.55)"
                }}>Aumentando il raggio aumentano copertura, comuni coinvolti e quantità consigliata.</div>
                </div>}
              {searchMode === "cap" && selectedCaps.length > 0 && <div style={{
                display: "flex",
                gap: 6,
                alignItems: "center",
                flexWrap: "wrap"
              }}>
                  <span style={{
                  fontFamily: F.sans,
                  fontSize: 10,
                  color: "rgba(255,255,255,.35)",
                  whiteSpace: "nowrap"
                }}>CAP selezionati:</span>
                  {selectedCaps.map(cap => <span key={cap} style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                  padding: "4px 9px",
                  borderRadius: 100,
                  background: `${col}18`,
                  border: `1px solid ${col}35`,
                  fontFamily: F.sans,
                  fontSize: 11,
                  fontWeight: 700,
                  color: col
                }}>
                       {cap}
                      <button onClick={() => {
                    setSelectedCaps(prev => prev.filter(c => c !== cap));
                    setCapDataMap(prev => {
                      const n = {
                        ...prev
                      };
                      delete n[cap];
                      return n;
                    });
                  }} style={{
                    background: "none",
                    border: "none",
                    color: "rgba(255,255,255,.4)",
                    cursor: "pointer",
                    fontSize: 13,
                    lineHeight: 1,
                    padding: 0,
                    marginLeft: 2
                  }}>-</button>
                    </span>)}
                </div>}

              {/* Dropdown "Layer mappa" (heatmap tematica) rimosso: era visibile
                  solo in Analisi Avanzata, dove ora la mappa non viene più mostrata
                  — un selettore di layer mappa senza mappa sarebbe un comando morto. */}
            </div>

            {/* BARRA COMPATTA DI CONSIGLIO SUL RAGGIO */}
            {!simplifiedMilano && radiusAdvisoryData && sharedCoveragePctText != null && <div style={{
              margin: "0 0 16px",
              padding: "12px 16px",
              borderRadius: 12,
              background: radiusAdvisoryData.status === "coperto" || radiusAdvisoryData.isDismissed ? "rgba(34, 197, 94, 0.08)" : "rgba(234, 179, 8, 0.1)",
              border: `1px solid ${radiusAdvisoryData.status === "coperto" || radiusAdvisoryData.isDismissed ? "rgba(34, 197, 94, 0.28)" : "rgba(234, 179, 8, 0.35)"}`,
              display: "flex",
              flexDirection: isMobile ? "column" : "row",
              alignItems: isMobile ? "flex-start" : "center",
              justifyContent: "space-between",
              gap: 12,
              transition: "all .2s ease"
            }}>
                <div style={{
                flex: 1
              }}>
                  <div style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  marginBottom: 4,
                  fontFamily: F.sans,
                  fontSize: 12,
                  fontWeight: 800,
                  color: radiusAdvisoryData.status === "coperto" || radiusAdvisoryData.isDismissed ? "#22C55E" : "#FACC15"
                }}>
                    <span style={{
                    display: "inline-flex"
                  }}>{radiusAdvisoryData.status === "coperto" || radiusAdvisoryData.isDismissed ? "✓" : <Step1Icon name="warning" size={13} />}</span>
                    <span>
                      {radiusAdvisoryData.isDismissed ? `Raggio confermato (${formatRadiusLabel(radiusAdvisoryData.currentRadius)})` : radiusAdvisoryData.status === "coperto" ? "Raggio coerente con la quantità" : radiusAdvisoryData.covPct < 25 || radiusAdvisoryData.status === "non_coperto" ? "Raggio ampio rispetto alla quantità" : "Copertura parziale dell'area"}
                    </span>
                  </div>
                  <div style={{
                  fontFamily: F.sans,
                  fontSize: 11,
                  color: "rgba(255,255,255,.76)",
                  lineHeight: 1.45
                }}>
                    {radiusAdvisoryData.isDismissed ? `Raggio di ${formatRadiusLabel(radiusAdvisoryData.currentRadius)} mantenuto per la distribuzione (${formatIntegerIT(radiusAdvisoryData.currQty)} volantini per una copertura stimata del ${sharedCoveragePctText}).` : radiusAdvisoryData.status === "coperto" ? `Con ${formatIntegerIT(radiusAdvisoryData.currQty)} volantini, il raggio selezionato (${formatRadiusLabel(radiusAdvisoryData.currentRadius)}) è coerente con il fabbisogno stimato dell'area (copertura al ${sharedCoveragePctText}).` : radiusAdvisoryData.covPct < 25 || radiusAdvisoryData.status === "non_coperto" ? `Con ${formatIntegerIT(radiusAdvisoryData.currQty)} volantini, il raggio selezionato copre circa il ${sharedCoveragePctText} del fabbisogno stimato dell'area. Per una distribuzione più concentrata puoi usare il raggio consigliato.` : `Con ${formatIntegerIT(radiusAdvisoryData.currQty)} volantini, il raggio selezionato copre circa il ${sharedCoveragePctText} del fabbisogno stimato dell'area (${formatIntegerIT(radiusAdvisoryData.currReq)} volantini per copertura completa). Puoi mantenere la selezione o concentrare la distribuzione sul raggio consigliato.`}
                  </div>
                </div>

                {!radiusAdvisoryData.isDismissed && radiusAdvisoryData.status !== "coperto" && radiusAdvisoryData.recRadius !== radiusAdvisoryData.currentRadius && <div style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                flexShrink: 0,
                width: isMobile ? "100%" : "auto",
                justifyContent: isMobile ? "flex-start" : "flex-end"
              }}>
                    <button type="button" onClick={() => updateActiveRadius(radiusAdvisoryData.recRadius)} style={{
                  padding: "7px 14px",
                  borderRadius: 8,
                  border: "1px solid #22C55E",
                  background: "#22C55E",
                  color: "#000",
                  fontFamily: F.sans,
                  fontSize: 11,
                  fontWeight: 800,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                  boxShadow: "0 2px 8px rgba(34,197,94,.35)",
                  transition: "all .15s ease"
                }}>
                      Usa raggio consigliato ({formatRadiusLabel(radiusAdvisoryData.recRadius)})
                    </button>
                    <button type="button" onClick={() => setDismissedAdvisoryRadius(radiusAdvisoryData.currentRadius)} style={{
                  padding: "7px 12px",
                  borderRadius: 8,
                  border: "1px solid rgba(255,255,255,.22)",
                  background: "rgba(255,255,255,.06)",
                  color: C.white,
                  fontFamily: F.sans,
                  fontSize: 11,
                  fontWeight: 800,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                  transition: "all .15s ease"
                }}>
                      Mantieni {formatRadiusLabel(radiusAdvisoryData.currentRadius)}
                    </button>
                  </div>}
              </div>}

            {/* Section — riga chip zone + pulsante "+ Aggiungi": overflow-x:auto
                da solo lasciava "+ Aggiungi un'altra zona / comune" (e le chip
                zona) fuori dal viewport senza alcuna affordance di scroll
                visibile su mobile ("tagliato", non davvero raggiungibile).
                flex-wrap va a capo invece di scrollare — tutto resta sempre
                visibile, stesso pattern esplicitamente richiesto per le righe di
                controlli (a differenza dello Stepper, dove lo scroll resta
                accettabile perche' e' una sequenza ordinata, non una riga di
                controlli indipendenti). */}
            <div style={{
              display: "flex",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 6,
              margin: "-4px 0 12px",
              paddingBottom: 2
            }}>
              {/* FASE 2 — selettore PUNTI VENDITA: ogni campaignZone e' un PV.
                  Compare solo con 2+ PV, cosi' il cliente con un solo
                  territorio vede lo Step 2 di sempre. */}
              {campaignZones.length > 1 && <div role="group" aria-label="Punti vendita della campagna" data-testid="pos-switcher" style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 6,
                width: "100%",
                minWidth: 0
              }}>
                {campaignZones.map((z, idx) => {
                  const isActive = z.id === data.activeZoneId;
                  const ready = z.readyForQuote === true;
                  const accent = ready ? "#22C55E" : "#FBBF24";
                  return <button key={z.id} type="button" data-testid="pos-chip" aria-pressed={isActive} title={getCampaignZoneLabel(z, idx)} onClick={() => selectCampaignZone(z.id)} style={{
                    minHeight: 36,
                    maxWidth: "100%",
                    minWidth: 0,
                    padding: "0 10px",
                    borderRadius: 8,
                    border: `${isActive ? 2 : 1}px solid ${isActive ? col : "rgba(255,255,255,.12)"}`,
                    background: isActive ? `${col}1f` : "rgba(255,255,255,.035)",
                    color: isActive ? C.white : "rgba(255,255,255,.66)",
                    fontFamily: F.sans,
                    fontSize: 11,
                    fontWeight: 800,
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6
                  }}>
                      <span aria-hidden="true" style={{ color: accent, fontSize: 12, flexShrink: 0 }}>{ready ? "✓" : "!"}</span>
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>{getCampaignZoneLabel(z, idx)}</span>
                      <span style={{ fontSize: 9, color: accent, flexShrink: 0 }}>{ready ? "Pronto" : "Da completare"}</span>
                    </button>;
                })}
              </div>}
              {campaignZones.length > 1 && (() => {
                const activeIdx = campaignZones.findIndex(z => z.id === data.activeZoneId);
                const activeZone = activeIdx >= 0 ? campaignZones[activeIdx] : null;
                if (!activeZone) return null;
                return <div data-testid="pos-active-editor" style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: 6,
                  width: "100%",
                  minWidth: 0
                }}>
                    <label htmlFor="pos-store-name" style={{ fontFamily: F.sans, fontSize: 11, fontWeight: 700, color: "rgba(255,255,255,.62)" }}>
                      Nome punto vendita {activeIdx + 1} (opzionale)
                    </label>
                    <input id="pos-store-name" data-testid="pos-store-name" type="text" maxLength={STORE_NAME_MAX_LENGTH} placeholder={`Punto vendita ${activeIdx + 1}`} value={activeZone.store_name || ""} onChange={e => renamePointOfSale(activeZone.id, e.target.value)} onBlur={e => renamePointOfSale(activeZone.id, e.target.value, true)} style={{
                      flex: "1 1 160px",
                      minWidth: 0,
                      minHeight: 36,
                      padding: "0 10px",
                      borderRadius: 8,
                      border: "1px solid rgba(255,255,255,.14)",
                      background: "rgba(255,255,255,.04)",
                      color: C.white,
                      fontFamily: F.sans,
                      fontSize: 12
                    }} />
                    <button type="button" data-testid="pos-delete" onClick={() => deletePointOfSale(activeZone.id)} style={{
                      minHeight: 36,
                      padding: "0 10px",
                      borderRadius: 8,
                      border: "1px solid rgba(248,113,113,.35)",
                      background: "rgba(248,113,113,.06)",
                      color: "#FCA5A5",
                      fontFamily: F.sans,
                      fontSize: 11,
                      fontWeight: 800,
                      cursor: "pointer",
                      whiteSpace: "nowrap"
                    }}>
                      Elimina punto vendita
                    </button>
                    <small style={{ width: "100%", color: "rgba(255,255,255,.72)", fontFamily: F.sans }}>
                      Il nome è un'etichetta. Cerca e seleziona l'indirizzo per impostare la zona di questo punto vendita.
                    </small>
                    <button type="button" data-testid="pos-search-address" onClick={() => {
                      switchToRadiusMode();
                      setDropOpen(true);
                      document.getElementById("step2-search-input")?.focus();
                      document.getElementById("step2-search-input")?.scrollIntoView({ block: "center", behavior: "smooth" });
                    }} style={{ minHeight: 40, padding: "0 12px", borderRadius: 8, border: `1px solid ${col}`, background: "transparent", color: C.white, cursor: "pointer" }}>
                      Cerca indirizzo per questo punto vendita
                    </button>
                  </div>;
              })()}
              <button type="button" onClick={() => setDropOpen(true)} style={{
                minHeight: 32,
                padding: "0 10px",
                borderRadius: 8,
                border: "1px solid rgba(255,255,255,.1)",
                background: "rgba(255,255,255,.04)",
                color: "rgba(255,255,255,.72)",
                fontFamily: F.sans,
                fontSize: 11,
                fontWeight: 800,
                cursor: "pointer",
                whiteSpace: "nowrap",
                flexShrink: 0
              }}>
                Modifica zona
              </button>
              {!simplifiedMilano && !isRadiusMode && (() => {
                const hasValidSearchPoint = Boolean(selectedSearchPoint && Number.isFinite(Number(selectedSearchPoint.lat)) && Number.isFinite(Number(selectedSearchPoint.lng)));
                const hasValidCityPoint = Boolean(!hasValidSearchPoint && city && Number.isFinite(Number(city.lat)) && Number.isFinite(Number(city.lng)));
                if (!hasValidSearchPoint && !hasValidCityPoint) return null;
                if (hasUnconfirmedAddressPoint) return null;
                let ctaLabel = "Usa raggio da questo punto";
                if (hasValidSearchPoint) {
                  const rawAddr = String(selectedSearchPoint.name || selectedSearchPoint.label || selectedSearchPoint.fullName || "").split(',')[0].trim();
                  if (rawAddr && rawAddr.length <= 28) {
                    ctaLabel = `Usa raggio da ${rawAddr}`;
                  }
                } else if (hasValidCityPoint) {
                  const rawCity = String(city.name || city.label || "").split(',')[0].trim();
                  if (rawCity) {
                    ctaLabel = `Usa raggio dal centro di ${rawCity}`;
                  }
                }
                return <button type="button" onClick={switchToRadiusMode} style={{
                  minHeight: 32,
                  padding: "0 10px",
                  borderRadius: 8,
                  border: "1px solid rgba(255,255,255,.1)",
                  background: "rgba(255,255,255,.04)",
                  color: "rgba(255,255,255,.82)",
                  fontFamily: F.sans,
                  fontSize: 11,
                  fontWeight: 800,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                  flexShrink: 0,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5
                }}>
                    <Step1Icon name="pin" size={12} />
                    <span>{ctaLabel}</span>
                  </button>;
              })()}
              <button type="button" onClick={resetActiveZone} style={{
                minHeight: 32,
                padding: "0 10px",
                borderRadius: 8,
                border: "1px solid rgba(255,255,255,.1)",
                background: "rgba(255,255,255,.03)",
                color: "rgba(255,255,255,.58)",
                fontFamily: F.sans,
                fontSize: 11,
                fontWeight: 800,
                cursor: "pointer",
                whiteSpace: "nowrap",
                flexShrink: 0
              }}>
                Reset zona
              </button>
              {/* Piu' comuni DENTRO lo stesso punto vendita (solo tab Comune):
                  comportamento invariato. Un nuovo PV si crea sempre con
                  "+ Aggiungi punto vendita", da qualsiasi modalita'. */}
              {searchMode === "municipality" && !nilManualMode && <button type="button" onClick={() => {
                setPendingAddMunicipality(true);
                setDropOpen(true);
                setSearch("");
              }} style={{
                minHeight: 32,
                padding: "0 10px",
                borderRadius: 8,
                border: `1px dashed ${col}`,
                background: `${col}0f`,
                color: col,
                fontFamily: F.sans,
                fontSize: 11,
                fontWeight: 900,
                cursor: "pointer",
                whiteSpace: "nowrap",
                flexShrink: 0
              }}>
                + Aggiungi comune
              </button>}
              <button type="button" data-testid="pos-add" onClick={handleAddZone} style={{
                minHeight: 36,
                padding: "0 12px",
                borderRadius: 8,
                border: `1px solid ${col}`,
                background: `${col}1a`,
                color: col,
                fontFamily: F.sans,
                fontSize: 11,
                fontWeight: 900,
                cursor: "pointer",
                whiteSpace: "nowrap",
                flexShrink: 0
              }}>
                + Aggiungi punto vendita
              </button>
            </div>
    </>
  );
}
