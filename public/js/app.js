const { JuegoTruco } = window.TrucoGame;
const { esCantoEnvidoValido, calcularEnvido } = window.TrucoRules;
const { ejecutarTurnoBot, registrarAprendizajeRival } = window.TrucoBot;
const { guardarPartidaEnHistorial, obtenerPerfilRival } = window.TrucoHeuristics || {};

const HUMANO_ID = "j1";
const BOT_ID = "j2";
const STORAGE_DIFICULTAD_KEY = "truco_carpincho_dificultad";
const DIFICULTADES_VALIDAS = ["normal", "dificil", "muy_dificil"];

const ETIQUETAS_DIFICULTAD = {
    normal: "Normal",
    dificil: "Difícil",
    muy_dificil: "Muy Difícil"
};

let dificultadActual = cargarDificultadGuardada();
let dificultadSeleccionadaModal = dificultadActual;
let partidaIniciada = false;

let juego = new JuegoTruco(2, 30);
juego.dificultad = dificultadActual;

let bloqueadoPorAnimacion = false;
let modalEnvidoAbierto = false;
let modalDificultadAbierto = true;
let modalReglasAbierto = false;
let animarReparto = true;
let ultimoValorCartelTantos = "";
let numeroMano = 1;

// Estado para deducción y picardía del Carpincho
let tantosEnvidoReveladosHumano = null;
let ultimaCartaJugadaHumano = null;
let ultimasFrasesCarpincho = [];

let mesaVisual = [];
let cartasVisiblesHumano = [...juego.obtenerJugador(HUMANO_ID).cartas];
let cartasVisiblesBotCount = juego.obtenerJugador(BOT_ID).cartas.length;
let globoTimeout = null;
let eventosManoActual = [];

// Registro de la ronda actual para alimentar el aprendizaje de la IA
let rondaStats = {
    humanoCantoEnvido: false,
    humanoCantoTruco: false,
    cartasInicialesHumano: [...juego.obtenerJugador(HUMANO_ID).cartas]
};

// Referencias DOM - Dificultad & Ayuda
const elRivalAiBadge = document.getElementById("rival-ai-badge");
const elDifficultyModal = document.getElementById("difficulty-modal");
const elDifficultyStartBtn = document.getElementById("difficulty-start-btn");
const elModalMemoryBadge = document.getElementById("modal-memory-badge");
const elDiffOptionCards = document.querySelectorAll(".diff-option-card");
const elRulesBtn = document.getElementById("rules-btn");
const elRulesModal = document.getElementById("rules-modal");
const elRulesModalClose = document.getElementById("rules-modal-close");

// Referencias DOM - Anotador
const elScoreColumn = document.getElementById("score-column");
const elMobileScoreToggle = document.getElementById("mobile-score-toggle");
const elMobileYouScore = document.getElementById("mobile-you-score");
const elMobileYouStage = document.getElementById("mobile-you-stage");
const elMobileRivalScore = document.getElementById("mobile-rival-score");
const elMobileRivalStage = document.getElementById("mobile-rival-stage");
const elYouScore = document.getElementById("you-score");
const elYouStage = document.getElementById("you-stage");
const elYouTally = document.getElementById("you-tally");
const elRivalScore = document.getElementById("rival-score");
const elRivalStage = document.getElementById("rival-stage");
const elRivalTally = document.getElementById("rival-tally");
const elMetaHandNumber = document.getElementById("meta-hand-number");
const elMetaManoPill = document.getElementById("meta-mano-pill");
const elMetaBazasDots = document.getElementById("meta-bazas-dots");

// Referencias DOM - Mesa y Rival
const elRivalStatus = document.getElementById("rival-status");
const elRivalCards = document.querySelector(".rival-cards");
const elCapyWrap = document.querySelector(".capy-wrap");
const elCapySpeech = document.getElementById("capy-speech");
const elCapySpeechText = document.getElementById("capy-speech-text");
const elTableStakesBadge = document.getElementById("table-stakes-badge");
const elTableStakesLabel = document.getElementById("table-stakes-label");
const elTableStakesValue = document.getElementById("table-stakes-value");
const elTableCards = document.getElementById("table-cards");
const elHand = document.querySelector(".hand");
const elRoundMessage = document.getElementById("round-message");

// Referencias DOM - Panel de Acciones, Historial y Móvil
const elDrawerBackdrop = document.getElementById("drawer-backdrop");
const elActionColumn = document.getElementById("action-column");
const elActionHeaderRow = document.querySelector(".action-header-row");
const elMobileDrawerTitle = document.getElementById("mobile-drawer-title");
const elMobileDrawerClose = document.getElementById("mobile-drawer-close");
const elMobileQuickControls = document.getElementById("mobile-quick-controls");
const elMobileQuickAction = document.getElementById("mobile-quick-action");
const elMobileQuickReject = document.getElementById("mobile-quick-reject");
const elMobileQuickRaise = document.getElementById("mobile-quick-raise");
const elMobileCallsToggle = document.getElementById("mobile-calls-toggle");
const elMobileCallsToggleLabel = document.getElementById("mobile-calls-toggle-label");
const elTurnStatus = document.getElementById("turn-status");
const elTurnTitle = document.getElementById("turn-title");
const elTurnCaption = document.getElementById("turn-caption");
const elCalls = document.querySelector(".calls");
const elFoldButton = document.querySelector(".fold-button");
const elHandLogDetails = document.getElementById("hand-log-details");
const elHandLogList = document.getElementById("hand-log-list");
const elHandLogCount = document.getElementById("hand-log-count");

// Referencias Modal Envido
const elEnvidoModal = document.getElementById("envido-modal");
const elEnvidoModalCard = document.getElementById("envido-modal-card");
const elEnvidoModalClose = document.getElementById("envido-modal-close");
const elEnvidoModalChain = document.getElementById("envido-modal-chain");
const elEnvidoModalTitle = document.getElementById("envido-modal-title");
const elEnvidoModalReason = document.getElementById("envido-modal-reason");
const elEnvidoBoxYou = document.getElementById("envido-box-you");
const elEnvidoBoxRival = document.getElementById("envido-box-rival");
const elEnvidoPointsYou = document.getElementById("envido-points-you");
const elEnvidoPointsRival = document.getElementById("envido-points-rival");
const elEnvidoModalAward = document.getElementById("envido-modal-award");

const NOMBRES_CARTA = {
    1: "Ancho",
    2: "Dos",
    3: "Tres",
    4: "Cuatro",
    5: "Cinco",
    6: "Seis",
    7: "Siete",
    10: "Sota",
    11: "Caballo",
    12: "Rey"
};

const NOMBRES_CANTO_ENVIDO = {
    ENVIDO: "Envido",
    REAL_ENVIDO: "Real Envido",
    FALTA_ENVIDO: "Falta Envido"
};

/* ================= MOTOR DE PICARDÍA Y DIÁLOGOS DEL CARPINCHO ================= */
const FRASES_ACCION_CARPINCHO = {
    CANTAR_TRUCO_1: [
        "¡TRUCO!",
        "¿Te animás a un TRUCO?",
        "Mirá qué lindo día para un TRUCO...",
        "A ver si te da el cuero: ¡TRUCO!",
        "Vamos poniendo picante la mesa... ¡TRUCO!",
        "¿Tenés con qué bancar un TRUCO?",
        "Te tiro un TRUCO arriba de la mesa."
    ],
    CANTAR_TRUCO_2: [
        "¡QUIERO RETRUCO!",
        "¿Eso nomás? ¡QUIERO RETRUCO!",
        "Me gustó la apuesta... ¡QUIERO RETRUCO!",
        "No me achico nada: ¡QUIERO RETRUCO!",
        "Subile un poquito más: ¡RETRUCO!",
        "¿Te quedás ahí o bancás el RETRUCO?"
    ],
    CANTAR_TRUCO_3: [
        "¡QUIERO VALE CUATRO!",
        "A todo o nada: ¡QUIERO VALE CUATRO!",
        "Poné los cuatro tantos en juego, ¡VALE CUATRO!",
        "Hoy vinimos a jugar en serio: ¡VALE CUATRO!",
        "¿Tenés espalda para un VALE CUATRO?"
    ],
    ACEPTAR_TRUCO: [
        "¡QUIERO!",
        "¡Por supuesto que QUIERO!",
        "Obviamente que QUIERO, tirá.",
        "¡QUIERO! A ver qué tenés.",
        "De una que QUIERO, no te tengo miedo.",
        "¿Cómo no voy a querer? ¡QUIERO!",
        "¡QUIERO! Jugá tranquilo."
    ],
    RECHAZAR_TRUCO: [
        "NO QUIERO, llevátela.",
        "Te la dejo esta vez, NO QUIERO.",
        "Mmm, te creo... NO QUIERO.",
        "Me agarraste sin nada, NO QUIERO.",
        "Hoy estoy generoso: NO QUIERO.",
        "Paso, NO QUIERO regalar tantos."
    ],
    CANTAR_ENVIDO: [
        "¡ENVIDO!",
        "A ver esos tantos... ¡ENVIDO!",
        "Contate los puntos que te canto ENVIDO.",
        "Vamos midiendo el terreno: ¡ENVIDO!",
        "¿Tenés algo para el ENVIDO?",
        "Arranquemos por lo lindo: ¡ENVIDO!"
    ],
    CANTAR_REAL_ENVIDO: [
        "¡REAL ENVIDO!",
        "Vamos por tres de entrada: ¡REAL ENVIDO!",
        "A ver si aguantás un REAL ENVIDO...",
        "Sin vueltas: ¡REAL ENVIDO!",
        "Tengo lindo juego para un REAL ENVIDO."
    ],
    CANTAR_FALTA_ENVIDO: [
        "¡FALTA ENVIDO!",
        "Definamos esto ya: ¡FALTA ENVIDO!",
        "Todo a la parrilla: ¡FALTA ENVIDO!",
        "Si tenés puntos, demostralo: ¡FALTA ENVIDO!"
    ],
    SUBIR_ENVIDO_ENVIDO: [
        "¡ENVIDO! Te lo redoblo.",
        "¿Dos nomás? ¡ENVIDO de vuelta!",
        "Me parece poco... ¡ENVIDO!",
        "Subimos la apuesta: ¡ENVIDO!"
    ],
    SUBIR_ENVIDO_REAL: [
        "¿Eso nomás? ¡REAL ENVIDO!",
        "Te quedaste corto: ¡REAL ENVIDO!",
        "Vamos a jugar por serio: ¡REAL ENVIDO!",
        "A ver si te animás al REAL ENVIDO..."
    ],
    SUBIR_ENVIDO_FALTA: [
        "¿Querés jugar fuerte? ¡FALTA ENVIDO!",
        "Te redoblo todo: ¡FALTA ENVIDO!",
        "Acá se ve quién tiene puntos: ¡FALTA ENVIDO!"
    ],
    ACEPTAR_ENVIDO: [
        "¡QUIERO! Cantá los tuyos.",
        "¡Por supuesto que QUIERO! A ver qué tenés.",
        "Obvio que QUIERO, poné los puntos.",
        "¡QUIERO! Tengo linda mesa.",
        "¡QUIERO! A ver si me ganás."
    ],
    RECHAZAR_ENVIDO: [
        "Se me caen los puntos de lo pesados que son, pero NO QUIERO.",
        "Hasta ahí no llego che, NO QUIERO.",
        "Te los regalo esta vez, NO QUIERO.",
        "Me corriste con la vaina, NO QUIERO.",
        "Tenía lindo juego pero NO QUIERO arriesgar.",
        "NO QUIERO, guardate esos tantos."
    ],
    RECHAZAR_ENVIDO_SUBIDO: [
        "Hasta ahí no llego che, NO QUIERO.",
        "Me pasaste por arriba con esa subida, NO QUIERO.",
        "Se me caen los puntos de lo pesados que son, pero NO QUIERO.",
        "Bueno, hasta ahí te sigo: NO QUIERO."
    ],
    IRSE_AL_MAZO: [
        "Safaste, ME VOY AL MAZO.",
        "Voy a ser bueno con vos, ME VOY AL MAZO.",
        "Ni gastemos cartas, ME VOY AL MAZO.",
        "Te doy ventaja, ME VOY AL MAZO.",
        "Hoy no salieron ni las figuras... AL MAZO.",
        "ME VOY AL MAZO, disfrutala.",
        "Te salvaste por esta mano, AL MAZO."
    ]
};

function elegirFraseSinRepetir(lista) {
    if (!Array.isArray(lista) || lista.length === 0) return "";
    const filtradas = lista.filter(f => !ultimasFrasesCarpincho.includes(f));
    const pool = filtradas.length > 0 ? filtradas : lista;
    const elegida = pool[Math.floor(Math.random() * pool.length)];
    ultimasFrasesCarpincho.push(elegida);
    if (ultimasFrasesCarpincho.length > 7) {
        ultimasFrasesCarpincho.shift();
    }
    return elegida;
}

function obtenerFraseAccionCarpincho(clave) {
    return elegirFraseSinRepetir(FRASES_ACCION_CARPINCHO[clave] || []);
}

function obtenerJerarquiaCarta(carta) {
    if (!carta) return 0;
    const { valor, palo } = carta;
    if (valor === 1 && palo === "espadas") return 14; // Macho
    if (valor === 1 && palo === "bastos") return 13;  // Hembra
    if (valor === 7 && palo === "espadas") return 12; // Siete de espadas
    if (valor === 7 && palo === "oros") return 11;    // Siete de oros
    if (valor === 3) return 10;
    if (valor === 2) return 9;
    if (valor === 1) return 8;                        // Anchos falsos
    if (valor === 12) return 7;
    if (valor === 11) return 6;
    if (valor === 10) return 5;
    if (valor === 7) return 4;                        // Sietes falsos
    if (valor === 6) return 3;
    if (valor === 5) return 2;
    return 1;                                         // Cuatro
}

function detectarMomentoEpico(cartaBot, cartaHumanoEnBaza, indiceBaza, rondaTerminada, ganadorRonda) {
    if (!cartaBot) return null;

    const jerBot = obtenerJerarquiaCarta(cartaBot);
    const jerHum = cartaHumanoEnBaza ? obtenerJerarquiaCarta(cartaHumanoEnBaza) : 0;
    const esMachoBot = cartaBot.valor === 1 && cartaBot.palo === "espadas";
    const esHembraBot = cartaBot.valor === 1 && cartaBot.palo === "bastos";
    const esHembraHum = cartaHumanoEnBaza && cartaHumanoEnBaza.valor === 1 && cartaHumanoEnBaza.palo === "bastos";

    if (esMachoBot && esHembraHum) {
        return elegirFraseSinRepetir([
            "Está perfecto, pero acá manda el Macho.",
            "Hermosa carta la hembra... lástima que yo tengo el Macho.",
            "Todo muy lindo con el de bastos, pero el Macho es el Macho.",
            "¿Pensabas ganar con la hembra? Permiso, llegó el Macho."
        ]);
    }

    if (jerBot >= 13 && (jerHum === 11 || jerHum === 12)) {
        return elegirFraseSinRepetir([
            "Muy lindo ese siete bravo, pero acá hay un ancho.",
            "Con un siete no me alcanzás, mirá lo que tengo.",
            "Te quedaste corto con el siete, maestro."
        ]);
    }

    if (jerBot === 12 && jerHum === 11) {
        return elegirFraseSinRepetir([
            "Siete por siete... ¡pero el mío es de espadas!",
            "Lindo el de oros, pero el de espadas manda.",
            "Te gané el duelo de sietes, papá."
        ]);
    }

    if (jerHum === 10 && jerBot > 10 && (indiceBaza >= 1 || rondaTerminada)) {
        return elegirFraseSinRepetir([
            "¿Tiraste un tres para asegurar? Mirá esto...",
            "Con un tres no alcanza cuando vengo armado.",
            "A dormir ese tres, hoy estoy dulce."
        ]);
    }

    if (esMachoBot && indiceBaza === 2) {
        return elegirFraseSinRepetir([
            "Guardé el Macho para el postre. Buenas noches.",
            "¿Querías ver el ancho de espadas? Acá lo tenés.",
            "Con el Macho en tercera no se discute.",
            "Permiso, pasa el rey de la baraja."
        ]);
    }

    if (esHembraBot && indiceBaza === 2 && rondaTerminada && ganadorRonda === "B") {
        return elegirFraseSinRepetir([
            "La hembra de bastos en tercera... partido liquidado.",
            "Me guardé el de bastos justo para este momento.",
            "Con la hembra en la última no hay vuelta atrás."
        ]);
    }

    if (indiceBaza === 2 && rondaTerminada && ganadorRonda === "B" && cartaHumanoEnBaza && jerBot > jerHum && jerHum >= 8) {
        return elegirFraseSinRepetir([
            "¡Te la di vuelta en la última! Qué mano hermosa.",
            "Justito sobre la hora para dejarte mirando.",
            "Parecía tuya, ¿no? Qué lindo es este juego.",
            "Guardé lo mejor para el final, como manda el manual."
        ]);
    }

    if (cartaHumanoEnBaza && jerBot === jerHum && jerBot >= 10 && !rondaTerminada) {
        return elegirFraseSinRepetir([
            "¡Empardamos! Se puso picante la mesa.",
            "Misma fuerza, ahora se define por mano."
        ]);
    }

    if (cartaBot.valor === 4 && cartaBot.palo === "copas" && cartaHumanoEnBaza && jerBot > jerHum) {
        return "¡Con el cuatro de copas te la gané! No te lo podés creer.";
    }

    return null;
}

function deducirCartaPorEnvido(cartaJugada, puntosEnvido) {
    if (!cartaJugada || puntosEnvido === null || puntosEnvido === undefined) return null;

    if (puntosEnvido >= 20) {
        const resto = puntosEnvido - 20;
        const valEnvido = cartaJugada.valor >= 10 ? 0 : cartaJugada.valor;
        const cartaRestante = resto - valEnvido;

        if (cartaRestante === 1 && cartaJugada.palo === "espadas") {
            return elegirFraseSinRepetir([
                "No te quedará el macho, ¿verdad? ;)",
                "Con esos puntos y el siete... tenés el ancho de espadas guardado."
            ]);
        }
        if (cartaRestante === 1 && cartaJugada.palo === "bastos") {
            return elegirFraseSinRepetir([
                "Mmm, me parece que te queda el ancho de bastos en la mano...",
                "No me digas que guardás la hembra de bastos ;)"
            ]);
        }
        if (cartaRestante === 7 && (cartaJugada.palo === "espadas" || cartaJugada.palo === "oros")) {
            return elegirFraseSinRepetir([
                "Ese punto me huele a que te queda un siete bravo...",
                `Ya te saqué la ficha, tenés un siete de ${cartaJugada.palo} ahí.`
            ]);
        }
        if (cartaRestante === 3) {
            return `Por esos tantos te queda un tres de ${cartaJugada.palo}, ¿o me equivoco?`;
        }
        if (cartaRestante === 2) {
            return `Te queda un dos de ${cartaJugada.palo} escondido, no me engañás.`;
        }
        if (cartaRestante === 0) {
            return `Ya sé que te queda una figura de ${cartaJugada.palo} por esos tantos...`;
        }
    } else if (puntosEnvido <= 7) {
        const valEnvido = cartaJugada.valor >= 10 ? 0 : cartaJugada.valor;
        if (valEnvido < puntosEnvido && puntosEnvido >= 6) {
            return `Todavía te queda un ${puntosEnvido} guardado, ya te hice la cuenta.`;
        }
    }

    return null;
}

function generarCharlaNormalCarpincho() {
    if (tantosEnvidoReveladosHumano !== null && ultimaCartaJugadaHumano) {
        const pista = deducirCartaPorEnvido(ultimaCartaJugadaHumano, tantosEnvidoReveladosHumano);
        if (pista && Math.random() < 0.78) {
            return pista;
        }
    }

    if (juego.resultadosBazas.length === 0 && !juego.estadoEnvido.jugado && Math.random() < 0.45) {
        return elegirFraseSinRepetir([
            "Cantame el primero si querés che, y te lo subo.",
            "¿No te animás al primero? Mirá que estoy esperando...",
            "Si tenés puntos, cantá el primero tranquilo.",
            "Está linda la primera para medir tantos..."
        ]);
    }

    if (juego.resultadosBazas.length === 1 && juego.estadoTruco.nivel === 0 && Math.random() < 0.48) {
        return elegirFraseSinRepetir([
            "Cantame el segundo si te animás...",
            "¿Y? ¿No vas a cantar el segundo?",
            "Se está poniendo linda la mano para el segundo...",
            "Si tenés cartas, cantá el segundo que te espero."
        ]);
    }

    if (ultimaCartaJugadaHumano && Math.random() < 0.42) {
        const c = ultimaCartaJugadaHumano;
        if (c.valor === 1 && (c.palo === "espadas" || c.palo === "bastos")) {
            return elegirFraseSinRepetir([
                "¡Epa! Sacaste la artillería pesada.",
                "Tranquilo che, no hacía falta tirar tanto.",
                "A la pelota, viniste con todo."
            ]);
        }
        if (c.valor === 4 || c.valor === 5 || c.valor === 6) {
            return elegirFraseSinRepetir([
                "¿Tirando la basura primero? Vieja táctica...",
                "Achicando de entrada, ¿eh?",
                "Esa carta no asusta ni al tero.",
                "Guardando lo bueno para el final, picarón."
            ]);
        }
    }

    if (Math.random() > 0.42) return null;

    const candidatos = [
        "Mmm, dejame pensar qué cara tenés hoy...",
        "El mate no se apura, y esta mano tampoco.",
        "No me hagas gestos que te leo la mente.",
        "¡Qué silencio en esta mesa!",
        "Ojo con lo que hacés ahora...",
        "Hoy estoy inspirado, avisado quedás."
    ];

    if (juego.puntos.B - juego.puntos.A >= 6) {
        candidatos.push(
            "¡Qué lindo viento sopla acá arriba!",
            "¿Querés que te preste unos fósforos?",
            "Andá preparando el mate que esto viene lindo."
        );
    } else if (juego.puntos.A - juego.puntos.B >= 6) {
        candidatos.push(
            "No te agrandés que esto recién empieza...",
            "Ahora vas a ver cómo remonto esto.",
            "Te estoy dando ventaja para que sea parejo."
        );
    }

    return elegirFraseSinRepetir(candidatos);
}

function cargarDificultadGuardada() {
    try {
        const params = new URLSearchParams(window.location.search);
        const porUrl = params.get("dificultad") || params.get("nivel");
        if (porUrl && DIFICULTADES_VALIDAS.includes(porUrl)) {
            guardarDificultadSeleccionada(porUrl);
            return porUrl;
        }
        const guardada = localStorage.getItem(STORAGE_DIFICULTAD_KEY);
        if (guardada && DIFICULTADES_VALIDAS.includes(guardada)) {
            return guardada;
        }
    } catch (_) {
        // Ignorar si localStorage no está disponible
    }
    return "dificil";
}

function guardarDificultadSeleccionada(nivel) {
    try {
        localStorage.setItem(STORAGE_DIFICULTAD_KEY, nivel);
    } catch (_) {
        // Ignorar si localStorage no está disponible
    }
}

function estaBloqueadaInteraccion() {
    return bloqueadoPorAnimacion || modalEnvidoAbierto || modalDificultadAbierto || modalReglasAbierto;
}

/* ================= HISTORIAL DE LA MANO ================= */
function registrarEventoMano(texto) {
    if (!texto) return;
    eventosManoActual.push(texto);
    renderHistorialMano();
}

function limpiarHistorialMano() {
    eventosManoActual = [];
    renderHistorialMano();
}

function renderHistorialMano() {
    if (!elHandLogList || !elHandLogCount) return;
    elHandLogCount.textContent = eventosManoActual.length;
    elHandLogList.innerHTML = "";
    if (eventosManoActual.length === 0) {
        elHandLogList.innerHTML = `<li class="log-empty">Todavía no hubo jugadas en esta mano.</li>`;
        return;
    }
    eventosManoActual.forEach(ev => {
        const li = document.createElement("li");
        li.textContent = ev;
        elHandLogList.appendChild(li);
    });
    elHandLogList.scrollTop = elHandLogList.scrollHeight;
}

/* ================= GESTIÓN DE DIFICULTAD Y MODALES ================= */
function actualizarUIBadgesDificultad() {
    const nombre = ETIQUETAS_DIFICULTAD[dificultadActual] || "Difícil";
    if (elRivalAiBadge) {
        elRivalAiBadge.textContent = `IA · ${nombre.toUpperCase()}`;
    }
    actualizarBadgeMemoriaModal();
}

function actualizarBadgeMemoriaModal() {
    if (!elModalMemoryBadge) return;
    let cant = 0;
    try {
        const raw = localStorage.getItem("truco_carpincho_historial_3p_v1");
        const parsed = raw ? JSON.parse(raw) : [];
        if (Array.isArray(parsed)) cant = Math.min(3, parsed.length);
    } catch (_) {
        cant = 0;
    }
    elModalMemoryBadge.textContent = cant > 0
        ? `Memoria: ${cant}/3 ${cant === 1 ? "partida" : "partidas"}`
        : "Memoria 3 partidas";
}

function marcarOpcionModal(nivel) {
    dificultadSeleccionadaModal = nivel;
    elDiffOptionCards.forEach(card => {
        const activa = card.dataset.selectDiff === nivel;
        card.classList.toggle("is-selected", activa);
        card.setAttribute("aria-checked", activa ? "true" : "false");
    });
}

function confirmarModalDificultad() {
    dificultadActual = dificultadSeleccionadaModal;
    guardarDificultadSeleccionada(dificultadActual);
    juego.dificultad = dificultadActual;

    if (obtenerPerfilRival) {
        obtenerPerfilRival(juego, true);
    }

    modalDificultadAbierto = false;
    if (elDifficultyModal) {
        elDifficultyModal.hidden = true;
    }

    actualizarUIBadgesDificultad();
    partidaIniciada = true;
    animarReparto = true;
    render();

    if (dificultadActual === "muy_dificil" && obtenerPerfilRival) {
        const perfil = obtenerPerfilRival(juego);
        if ((perfil.partidasRecordadas || 0) > 0) {
            mostrarGloboCarpincho("Ya conozco tu estilo, no me vas a engañar fácil...", "banter", 2800);
        }
    }

    verificarTurnoBot();
}

function inicializarEventosDificultad() {
    elDiffOptionCards.forEach(card => {
        card.addEventListener("click", () => {
            const nivel = card.dataset.selectDiff;
            if (nivel && DIFICULTADES_VALIDAS.includes(nivel)) {
                marcarOpcionModal(nivel);
            }
        });
    });

    if (elDifficultyStartBtn) {
        elDifficultyStartBtn.addEventListener("click", confirmarModalDificultad);
    }
}

function abrirModalReglas() {
    cerrarDrawersMovil();
    modalReglasAbierto = true;
    if (elRulesModal) elRulesModal.hidden = false;
    if (elRulesModalClose) elRulesModalClose.focus();
}

function cerrarModalReglas() {
    if (!modalReglasAbierto) return;
    modalReglasAbierto = false;
    if (elRulesModal) elRulesModal.hidden = true;
    render();
}

if (elRulesBtn) elRulesBtn.addEventListener("click", abrirModalReglas);
if (elRulesModalClose) elRulesModalClose.addEventListener("click", cerrarModalReglas);
if (elRulesModal) {
    elRulesModal.addEventListener("click", (e) => {
        if (e.target === elRulesModal) cerrarModalReglas();
    });
}

/* ================= DRAWERS MÓVILES ================= */
function esPantallaMovil() {
    return window.innerWidth <= 767;
}

function cerrarDrawersMovil() {
    if (elScoreColumn) elScoreColumn.classList.remove("is-open");
    if (elMobileScoreToggle) elMobileScoreToggle.setAttribute("aria-expanded", "false");
    if (elActionColumn) elActionColumn.classList.remove("is-open");
    if (elMobileCallsToggle) elMobileCallsToggle.setAttribute("aria-expanded", "false");
    if (esPantallaMovil() && elHandLogDetails && elHandLogDetails.open) {
        elHandLogDetails.open = false;
    }
    if (elDrawerBackdrop) elDrawerBackdrop.hidden = true;
}

function inicializarEventosMovil() {
    if (elMobileScoreToggle && elScoreColumn) {
        elMobileScoreToggle.addEventListener("click", () => {
            const abrir = !elScoreColumn.classList.contains("is-open");
            cerrarDrawersMovil();
            if (abrir) {
                elScoreColumn.classList.add("is-open");
                elMobileScoreToggle.setAttribute("aria-expanded", "true");
                if (elDrawerBackdrop) elDrawerBackdrop.hidden = false;
            }
        });
    }

    if (elMobileCallsToggle && elActionColumn) {
        elMobileCallsToggle.addEventListener("click", () => {
            const abrir = !elActionColumn.classList.contains("is-open");
            cerrarDrawersMovil();
            if (abrir) {
                elActionColumn.classList.add("is-open");
                elMobileCallsToggle.setAttribute("aria-expanded", "true");
                if (elDrawerBackdrop) elDrawerBackdrop.hidden = false;
            }
        });
    }

    if (elHandLogDetails) {
        elHandLogDetails.addEventListener("toggle", () => {
            if (!esPantallaMovil()) return;
            if (elHandLogDetails.open) {
                if (elScoreColumn) elScoreColumn.classList.remove("is-open");
                if (elMobileScoreToggle) elMobileScoreToggle.setAttribute("aria-expanded", "false");
                if (elActionColumn) elActionColumn.classList.remove("is-open");
                if (elMobileCallsToggle) elMobileCallsToggle.setAttribute("aria-expanded", "false");
                if (elDrawerBackdrop) elDrawerBackdrop.hidden = false;
            } else {
                const otroAbierto =
                    (elScoreColumn && elScoreColumn.classList.contains("is-open")) ||
                    (elActionColumn && elActionColumn.classList.contains("is-open"));
                if (!otroAbierto && elDrawerBackdrop) {
                    elDrawerBackdrop.hidden = true;
                }
            }
        });
    }

    if (elMobileDrawerClose) {
        elMobileDrawerClose.addEventListener("click", cerrarDrawersMovil);
    }

    if (elDrawerBackdrop) {
        elDrawerBackdrop.addEventListener("click", cerrarDrawersMovil);
    }
}

/* ================= UTILIDADES Y GLOBO ================= */
function formatearCarta(carta) {
    return `${NOMBRES_CARTA[carta.valor]} de ${carta.palo}`;
}

function mostrarMensaje(texto) {
    elRoundMessage.textContent = texto || "";
}

function mostrarGloboCarpincho(texto, variante = "truco", duracion = 3200) {
    if (!texto) return;
    if (globoTimeout) {
        clearTimeout(globoTimeout);
        globoTimeout = null;
    }
    elCapySpeech.classList.remove("is-envido", "is-truco", "is-reject", "is-banter");
    if (variante) {
        elCapySpeech.classList.add(`is-${variante}`);
    }
    elCapySpeechText.textContent = texto;
    elCapySpeech.hidden = false;
    elCapyWrap.classList.add("is-speaking");

    elCapySpeech.style.animation = "none";
    void elCapySpeech.offsetWidth;
    elCapySpeech.style.animation = "";

    globoTimeout = setTimeout(() => {
        ocultarGloboCarpincho();
    }, duracion);
}

function ocultarGloboCarpincho() {
    if (globoTimeout) {
        clearTimeout(globoTimeout);
        globoTimeout = null;
    }
    elCapySpeech.hidden = true;
    elCapyWrap.classList.remove("is-speaking");
}

function abrirModalEnvido({ ganador, tantosHumano, tantosBot, puntosGanados, cadenaCantos, eraManoHumano }) {
    cerrarDrawersMovil();
    modalEnvidoAbierto = true;
    const ganoHumano = ganador === "A";

    elEnvidoModalCard.classList.remove("is-win", "is-lose");
    elEnvidoModalCard.classList.add(ganoHumano ? "is-win" : "is-lose");

    elEnvidoBoxYou.classList.toggle("is-winner", ganoHumano);
    elEnvidoBoxRival.classList.toggle("is-winner", !ganoHumano);

    const etiquetaCadena = (cadenaCantos || ["ENVIDO"])
        .map(c => NOMBRES_CANTO_ENVIDO[c] || c)
        .join(" · ");
    elEnvidoModalChain.textContent = etiquetaCadena.toUpperCase();

    elEnvidoModalTitle.textContent = ganoHumano
        ? "¡Ganaste el envido!"
        : "Perdiste el envido";

    if (tantosHumano === tantosBot) {
        elEnvidoModalReason.textContent = eraManoHumano
            ? `Empate en ${tantosHumano} · Ganás por ser mano`
            : `Empate en ${tantosHumano} · Gana Carpincho por ser mano`;
    } else {
        elEnvidoModalReason.textContent = ganoHumano
            ? `${tantosHumano} tantos contra ${tantosBot}`
            : `${tantosBot} tantos contra ${tantosHumano}`;
    }

    elEnvidoPointsYou.textContent = tantosHumano;
    elEnvidoPointsRival.textContent = tantosBot;

    const palabraTantos = puntosGanados === 1 ? "tanto" : "tantos";
    elEnvidoModalAward.textContent = ganoHumano
        ? `+${puntosGanados} ${palabraTantos} para vos`
        : `+${puntosGanados} ${palabraTantos} para Carpincho`;

    elEnvidoModal.hidden = false;
    elEnvidoModalClose.focus();
}

function cerrarModalEnvido() {
    if (!modalEnvidoAbierto) return;
    elEnvidoModal.hidden = true;
    modalEnvidoAbierto = false;
    render();
    verificarTurnoBot();
}

elEnvidoModalClose.addEventListener("click", cerrarModalEnvido);
elEnvidoModal.addEventListener("click", (e) => {
    if (e.target === elEnvidoModal) cerrarModalEnvido();
});
document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
        if (modalReglasAbierto) cerrarModalReglas();
        else if (modalEnvidoAbierto) cerrarModalEnvido();
        else if (!modalDificultadAbierto) cerrarDrawersMovil();
    }
});

function sincronizarCartasVisibles() {
    cartasVisiblesHumano = [...juego.obtenerJugador(HUMANO_ID).cartas];
    cartasVisiblesBotCount = juego.obtenerJugador(BOT_ID).cartas.length;
}

function prepararTrackingNuevaRonda() {
    tantosEnvidoReveladosHumano = null;
    ultimaCartaJugadaHumano = null;
    rondaStats = {
        humanoCantoEnvido: false,
        humanoCantoTruco: false,
        cartasInicialesHumano: [...juego.obtenerJugador(HUMANO_ID).cartas]
    };
}

function reiniciarPartida() {
    if (guardarPartidaEnHistorial) {
        guardarPartidaEnHistorial(juego, false);
    }

    cerrarDrawersMovil();
    ocultarGloboCarpincho();
    modalEnvidoAbierto = false;
    elEnvidoModal.hidden = true;
    bloqueadoPorAnimacion = false;

    juego = new JuegoTruco(2, 30);
    juego.dificultad = dificultadActual;
    numeroMano = 1;
    mesaVisual = [];
    limpiarHistorialMano();
    animarReparto = true;

    sincronizarCartasVisibles();
    prepararTrackingNuevaRonda();
    actualizarUIBadgesDificultad();

    elRivalStatus.textContent = "Esperando";
    mostrarMensaje("");
    render();

    if (dificultadActual === "muy_dificil" && obtenerPerfilRival) {
        const perfil = obtenerPerfilRival(juego);
        if ((perfil.partidasRecordadas || 0) > 0) {
            mostrarGloboCarpincho("Ya conozco tu estilo, no me vas a engañar fácil...", "banter", 2600);
        }
    }

    verificarTurnoBot();
}

/* ================= RENDER ANOTADOR (FÓSFOROS DORADOS Y ROJOS) ================= */
function generarSVGFosforos(puntos) {
    const boxes = [
        { x: 12, y: 8 },
        { x: 68, y: 8 },
        { x: 124, y: 8 },
        { x: 12, y: 54 },
        { x: 68, y: 54 },
        { x: 124, y: 54 }
    ];
    const size = 34;
    let svgContent = `<line x1="8" y1="48" x2="162" y2="48" stroke="rgba(226, 169, 59, 0.34)" stroke-width="1.2" stroke-dasharray="3 3"/>`;

    boxes.forEach((box, idx) => {
        const count = Math.max(0, Math.min(5, puntos - idx * 5));
        svgContent += `<rect x="${box.x}" y="${box.y}" width="${size}" height="${size}" rx="3" fill="none" stroke="rgba(244, 239, 226, 0.1)" stroke-width="1"/>`;

        const palitos = [
            { x1: box.x, y1: box.y + size, x2: box.x, y2: box.y, hx: box.x, hy: box.y },
            { x1: box.x, y1: box.y, x2: box.x + size, y2: box.y, hx: box.x + size, hy: box.y },
            { x1: box.x + size, y1: box.y, x2: box.x + size, y2: box.y + size, hx: box.x + size, hy: box.y + size },
            { x1: box.x + size, y1: box.y + size, x2: box.x, y2: box.y + size, hx: box.x, hy: box.y + size },
            { x1: box.x + 2, y1: box.y + size - 2, x2: box.x + size - 2, y2: box.y + 2, hx: box.x + size - 2, hy: box.y + 2 }
        ];

        for (let i = 0; i < count; i++) {
            const p = palitos[i];
            svgContent += `<line x1="${p.x1}" y1="${p.y1}" x2="${p.x2}" y2="${p.y2}" stroke="#e8bd74" stroke-width="3.2" stroke-linecap="round"/>`;
            svgContent += `<circle cx="${p.hx}" cy="${p.hy}" r="2.8" fill="#ff5e3a"/>`;
        }
    });

    return `<svg viewBox="0 0 170 96" aria-hidden="true">${svgContent}</svg>`;
}

/* ================= RENDER GENERAL ================= */
function render() {
    renderMarcador();
    renderFichaRonda();
    renderCartelMesa();
    renderRival();
    renderMesa();
    renderManoHumano();
    renderEstadoTurno();
    renderBotonesCanto();
    renderBotonMazo();
}

function renderMarcador() {
    const ptsA = juego.puntos.A;
    const ptsB = juego.puntos.B;
    const buenasA = ptsA >= 15;
    const buenasB = ptsB >= 15;
    const etapaA = buenasA ? "BUENAS" : "MALAS";
    const etapaB = buenasB ? "BUENAS" : "MALAS";

    elYouScore.textContent = ptsA;
    elYouStage.textContent = etapaA;
    elYouStage.classList.toggle("is-buenas", buenasA);
    elYouTally.setAttribute("aria-label", `Anotador con ${ptsA} tantos`);
    elYouTally.innerHTML = generarSVGFosforos(ptsA);

    elRivalScore.textContent = ptsB;
    elRivalStage.textContent = etapaB;
    elRivalStage.classList.toggle("is-buenas", buenasB);
    elRivalTally.setAttribute("aria-label", `Anotador con ${ptsB} tantos`);
    elRivalTally.innerHTML = generarSVGFosforos(ptsB);

    if (elMobileYouScore) elMobileYouScore.textContent = ptsA;
    if (elMobileYouStage) elMobileYouStage.textContent = etapaA;
    if (elMobileRivalScore) elMobileRivalScore.textContent = ptsB;
    if (elMobileRivalStage) elMobileRivalStage.textContent = etapaB;
}

function renderFichaRonda() {
    if (elMetaHandNumber) {
        elMetaHandNumber.textContent = `Mano #${numeroMano}`;
    }
    if (elMetaManoPill) {
        const sosMano = juego.obtenerEquipoMano() === "A";
        elMetaManoPill.textContent = sosMano ? "Sos mano" : "Mano él";
        elMetaManoPill.classList.toggle("is-rival-mano", !sosMano);
    }
    if (elMetaBazasDots) {
        const dots = elMetaBazasDots.querySelectorAll(".baza-dot");
        dots.forEach((dot, idx) => {
            dot.classList.remove("is-you", "is-rival", "is-tie");
            const res = juego.resultadosBazas[idx];
            if (!res) return;
            if (res.ganador === "A") dot.classList.add("is-you");
            else if (res.ganador === "B") dot.classList.add("is-rival");
            else dot.classList.add("is-tie");
        });
    }
}

function renderCartelMesa() {
    if (!elTableStakesBadge || !elTableStakesLabel || !elTableStakesValue) return;

    const nivel = juego.estadoTruco.nivel;
    const valorMano = nivel + 1;
    let etiqueta = "MANO SIMPLE";
    let textoValor = `${valorMano} ${valorMano === 1 ? "tanto" : "tantos"}`;

    elTableStakesBadge.classList.remove("is-truco-active", "is-envido-active");

    if (juego.estadoEnvido.pendiente) {
        etiqueta = "ENVIDO EN CURSO";
        const cantos = juego.estadoEnvido.cantos;
        const ultimo = cantos[cantos.length - 1];
        textoValor = NOMBRES_CANTO_ENVIDO[ultimo] || "Envido";
        elTableStakesBadge.classList.add("is-envido-active");
    } else if (nivel > 0) {
        const nombresNivel = { 1: "TRUCO", 2: "RETRUCO", 3: "VALE CUATRO" };
        etiqueta = juego.estadoTruco.pendiente
            ? `${nombresNivel[nivel]} CANTADO`
            : `${nombresNivel[nivel]} QUERIDO`;
        textoValor = `${valorMano} tantos`;
        elTableStakesBadge.classList.add("is-truco-active");
    }

    elTableStakesLabel.textContent = etiqueta;
    elTableStakesValue.textContent = textoValor;

    const firmaActual = `${etiqueta}|${textoValor}`;
    if (ultimoValorCartelTantos && ultimoValorCartelTantos !== firmaActual) {
        elTableStakesBadge.classList.remove("is-pulse");
        void elTableStakesBadge.offsetWidth;
        elTableStakesBadge.classList.add("is-pulse");
    }
    ultimoValorCartelTantos = firmaActual;
}

function renderRival() {
    elRivalCards.innerHTML = "";
    for (let i = 0; i < cartasVisiblesBotCount; i++) {
        const img = document.createElement("img");
        img.src = `../src/img/assets/card-back-${(i % 3) + 1}.svg`;
        img.alt = "Carta del carpincho";
        elRivalCards.appendChild(img);
    }
}

function renderMesa() {
    elTableCards.innerHTML = "";
    const nombresBaza = ["1ra", "2da", "3ra"];

    for (let b = 0; b < 3; b++) {
        const par = mesaVisual.slice(b * 2, b * 2 + 2);
        const col = document.createElement("div");
        col.className = "baza-pair";

        const label = document.createElement("span");
        label.className = "baza-label";
        label.textContent = nombresBaza[b];
        col.appendChild(label);

        const jugadaBot = par.find(j => j.jugadorId === BOT_ID);
        const jugadaHumano = par.find(j => j.jugadorId === HUMANO_ID);
        const resultadoBaza = juego.resultadosBazas[b];

        const slotBot = document.createElement("div");
        slotBot.className = "table-card-slot";
        if (jugadaBot) {
            slotBot.classList.add("has-card");
            if (resultadoBaza && resultadoBaza.ganador === "B") {
                slotBot.classList.add("is-baza-winner");
            }
            slotBot.innerHTML = `<img src="../src/img/cards/sobremesa-${jugadaBot.carta.id}.jpg" alt="${formatearCarta(jugadaBot.carta)}">`;
        }

        const slotHumano = document.createElement("div");
        slotHumano.className = "table-card-slot";
        if (jugadaHumano) {
            slotHumano.classList.add("has-card");
            if (resultadoBaza && resultadoBaza.ganador === "A") {
                slotHumano.classList.add("is-baza-winner");
            }
            slotHumano.innerHTML = `<img src="../src/img/cards/sobremesa-${jugadaHumano.carta.id}.jpg" alt="${formatearCarta(jugadaHumano.carta)}">`;
        }

        col.appendChild(slotBot);
        col.appendChild(slotHumano);
        elTableCards.appendChild(col);
    }
}

function renderManoHumano() {
    elHand.innerHTML = "";
    const puedeTirar =
        !estaBloqueadaInteraccion() &&
        !juego.partidaTerminada &&
        !juego.estadoTruco.pendiente &&
        !juego.estadoEnvido.pendiente &&
        juego.obtenerJugadorTurno().id === HUMANO_ID;

    cartasVisiblesHumano.forEach((carta, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "playing-card";
        if (animarReparto) {
            btn.classList.add("is-dealing");
            btn.style.animationDelay = `${idx * 65}ms`;
        }
        btn.disabled = !puedeTirar;
        btn.title = formatearCarta(carta);
        btn.innerHTML = `<img src="../src/img/cards/sobremesa-${carta.id}.jpg" alt="${formatearCarta(carta)}">`;
        btn.addEventListener("click", () => onJugarCarta(carta));
        elHand.appendChild(btn);
    });

    animarReparto = false;
}

function renderEstadoTurno() {
    const nombresVuelta = ["Primera vuelta", "Segunda vuelta", "Tercera vuelta"];
    const vueltaTxt = nombresVuelta[Math.min(juego.resultadosBazas.length, 2)];
    const manoTxt = juego.obtenerEquipoMano() === "A" ? "sos mano" : "es mano Carpincho";
    elTurnCaption.textContent = `${vueltaTxt} · ${manoTxt}`;

    const requiereRespuestaHumana =
        (juego.estadoEnvido.pendiente && juego.estadoEnvido.equipoQueDebeResponder === "A") ||
        (juego.estadoTruco.pendiente && juego.estadoTruco.equipoQueDebeResponder === "A");

    const esTuTurnoLibre =
        !requiereRespuestaHumana &&
        !juego.partidaTerminada &&
        !estaBloqueadaInteraccion() &&
        juego.obtenerJugadorTurno().id === HUMANO_ID;

    elActionColumn.classList.toggle("is-urgent", requiereRespuestaHumana && !juego.partidaTerminada);
    if (elTurnStatus) {
        elTurnStatus.classList.toggle("is-alert", requiereRespuestaHumana && !juego.partidaTerminada);
        elTurnStatus.classList.toggle("is-your-turn", esTuTurnoLibre);
    }

    if (juego.partidaTerminada) {
        elTurnTitle.textContent = juego.ganadorPartida === "A" ? "¡Ganaste la partida!" : "Ganó Carpincho";
        elTurnCaption.textContent = `Resultado final: ${juego.puntos.A} a ${juego.puntos.B}`;
        return;
    }

    if (juego.estadoEnvido.pendiente && juego.estadoEnvido.equipoQueDebeResponder === "A") {
        elTurnTitle.textContent = "Respondé el envido";
    } else if (juego.estadoTruco.pendiente && juego.estadoTruco.equipoQueDebeResponder === "A") {
        elTurnTitle.textContent = "Respondé el truco";
    } else if (esTuTurnoLibre) {
        elTurnTitle.textContent = "Es tu turno";
    } else {
        elTurnTitle.textContent = "Turno de Carpincho";
    }
}

function crearBotonCanto({ titulo, subtitulo, variante, icono, habilitado, onClick }) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `call-button ${variante}`;
    btn.disabled = !habilitado || estaBloqueadaInteraccion() || juego.partidaTerminada;

    const iconoHTML = icono ? `<img src="../src/img/assets/${icono}" alt="">` : "";
    btn.innerHTML = `<span><strong>${titulo}</strong><small>${subtitulo}</small></span>${iconoHTML}`;
    if (habilitado && onClick) {
        btn.addEventListener("click", () => {
            cerrarDrawersMovil();
            onClick();
        });
    }
    return btn;
}

function crearFilaEnvido(subidasDisponibles, onSelect) {
    const row = document.createElement("div");
    row.className = "envido-pill-row";
    const deshabilitado = estaBloqueadaInteraccion() || juego.partidaTerminada;

    subidasDisponibles.forEach(item => {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "envido-chip";
        chip.disabled = deshabilitado;
        chip.innerHTML = `<strong>${item.titulo}</strong><span>${item.sub}</span>`;
        chip.addEventListener("click", () => {
            cerrarDrawersMovil();
            onSelect(item.tipo);
        });
        row.appendChild(chip);
    });
    return row;
}

/**
 * Configura la barra inferior en móvil según las opciones reales de canto:
 * - Solo muestra el menú desplegable cuando hay más de una opción real (1ª vuelta con Envido disponible, o al subir Envido).
 * - Cuando pasó el envido y solo queda Truco / Retruco / Vale cuatro, muestra ese único botón directo sin desplegable.
 * - Cuando te cantan Truco, Retruco o Real Envido, muestra 3 botones directos (Quiero, No quiero, Subida) sin desplegable.
 * - Cuando te cantan Vale cuatro o Falta Envido, muestra 2 botones directos (Quiero, No quiero) sin desplegable.
 */
function configurarBarraMovil({
    apilado = false,
    gridClase = "",
    accionPrincipal = null,
    accionRechazo = null,
    accionSubida = null,
    mostrarDesplegable = false,
    textoDesplegable = "Cantos",
    claseDesplegable = "",
    tituloDrawer = "Cantos"
}) {
    if (elActionHeaderRow) {
        elActionHeaderRow.classList.toggle("is-stacked", apilado);
    }
    if (elMobileQuickControls) {
        elMobileQuickControls.className = `mobile-quick-controls ${gridClase}`.trim();
    }
    if (elMobileDrawerTitle) {
        elMobileDrawerTitle.textContent = tituloDrawer;
    }

    const bloqueado = estaBloqueadaInteraccion();

    if (elMobileQuickAction) {
        if (!accionPrincipal || bloqueado) {
            elMobileQuickAction.hidden = true;
            elMobileQuickAction.onclick = null;
        } else {
            elMobileQuickAction.hidden = false;
            elMobileQuickAction.textContent = accionPrincipal.texto;
            elMobileQuickAction.className = `mobile-quick-btn ${accionPrincipal.clase || ""}`.trim();
            elMobileQuickAction.onclick = () => {
                cerrarDrawersMovil();
                accionPrincipal.onClick();
            };
        }
    }

    if (elMobileQuickReject) {
        if (!accionRechazo || bloqueado) {
            elMobileQuickReject.hidden = true;
            elMobileQuickReject.onclick = null;
        } else {
            elMobileQuickReject.hidden = false;
            elMobileQuickReject.textContent = accionRechazo.texto || "No quiero";
            elMobileQuickReject.className = "mobile-quick-btn is-reject";
            elMobileQuickReject.onclick = () => {
                cerrarDrawersMovil();
                accionRechazo.onClick();
            };
        }
    }

    if (elMobileQuickRaise) {
        if (!accionSubida || bloqueado) {
            elMobileQuickRaise.hidden = true;
            elMobileQuickRaise.onclick = null;
        } else {
            elMobileQuickRaise.hidden = false;
            elMobileQuickRaise.textContent = accionSubida.texto;
            elMobileQuickRaise.className = `mobile-quick-btn ${accionSubida.clase || "is-raise-truco"}`.trim();
            elMobileQuickRaise.onclick = () => {
                cerrarDrawersMovil();
                accionSubida.onClick();
            };
        }
    }

    if (elMobileCallsToggle) {
        if (!mostrarDesplegable || bloqueado) {
            elMobileCallsToggle.hidden = true;
            if (elActionColumn && elActionColumn.classList.contains("is-open")) {
                cerrarDrawersMovil();
            }
        } else {
            elMobileCallsToggle.hidden = false;
            elMobileCallsToggle.className = `mobile-menu-toggle ${claseDesplegable}`.trim();
            if (elMobileCallsToggleLabel) {
                elMobileCallsToggleLabel.textContent = textoDesplegable;
            }
        }
    }
}

function renderBotonesCanto() {
    elCalls.innerHTML = "";
    const deshabilitado = estaBloqueadaInteraccion() || juego.partidaTerminada;

    if (juego.partidaTerminada) {
        configurarBarraMovil({
            apilado: true,
            gridClase: "is-grid-1",
            accionPrincipal: {
                texto: "Jugar de nuevo",
                clase: "is-green",
                onClick: reiniciarPartida
            },
            mostrarDesplegable: false
        });

        elCalls.insertAdjacentHTML("beforeend", `<p class="section-kicker">PARTIDA FINALIZADA</p>`);
        const btnReset = document.createElement("button");
        btnReset.type = "button";
        btnReset.className = "call-button call-green";
        btnReset.innerHTML = `<span><strong>Jugar de nuevo</strong><small>Arrancar una mesa nueva a 30</small></span><img src="../src/img/assets/icon-truco.svg" alt="">`;
        btnReset.addEventListener("click", () => {
            cerrarDrawersMovil();
            reiniciarPartida();
        });
        elCalls.appendChild(btnReset);
        return;
    }

    const esTurnoHumano = juego.obtenerJugadorTurno().id === HUMANO_ID;

    // 1. RESPUESTA DE ENVIDO
    if (juego.estadoEnvido.pendiente && juego.estadoEnvido.equipoQueDebeResponder === "A") {
        const cantos = juego.estadoEnvido.cantos;
        const subidas = [
            { tipo: "ENVIDO", titulo: "Envido", sub: "+2 pts" },
            { tipo: "REAL_ENVIDO", titulo: "Real", sub: "+3 pts" },
            { tipo: "FALTA_ENVIDO", titulo: "Falta", sub: "Falta" }
        ].filter(s => esCantoEnvidoValido(cantos, s.tipo));

        if (subidas.length > 1) {
            // Hay más de una opción para subir el envido -> Quiero, No quiero y desplegable "Subir envido"
            configurarBarraMovil({
                apilado: true,
                gridClase: "is-grid-dropdown",
                accionPrincipal: {
                    texto: "Quiero",
                    clase: "is-gold",
                    onClick: () => onResponderEnvido("aceptar")
                },
                accionRechazo: {
                    texto: "No quiero",
                    onClick: () => onResponderEnvido("rechazar")
                },
                mostrarDesplegable: true,
                textoDesplegable: "Subir envido",
                claseDesplegable: "is-raise-envido",
                tituloDrawer: "Subir envido"
            });
        } else if (subidas.length === 1) {
            // Cantó Real Envido -> 3 opciones directas sin desplegable: Quiero, No quiero, Falta envido
            configurarBarraMovil({
                apilado: true,
                gridClase: "is-grid-3",
                accionPrincipal: {
                    texto: "Quiero",
                    clase: "is-gold",
                    onClick: () => onResponderEnvido("aceptar")
                },
                accionRechazo: {
                    texto: "No quiero",
                    onClick: () => onResponderEnvido("rechazar")
                },
                accionSubida: {
                    texto: "Falta envido",
                    clase: "is-raise-envido",
                    onClick: () => onResponderEnvido("subir", "FALTA_ENVIDO")
                },
                mostrarDesplegable: false
            });
        } else {
            // Cantó Falta Envido -> 2 opciones directas sin desplegable: Quiero, No quiero
            configurarBarraMovil({
                apilado: true,
                gridClase: "is-grid-2",
                accionPrincipal: {
                    texto: "Quiero",
                    clase: "is-gold",
                    onClick: () => onResponderEnvido("aceptar")
                },
                accionRechazo: {
                    texto: "No quiero",
                    onClick: () => onResponderEnvido("rechazar")
                },
                mostrarDesplegable: false
            });
        }

        // En móvil este bloque no se repite dentro del desplegable porque Quiero/No quiero ya están abajo
        const group = document.createElement("div");
        group.className = "call-group is-mobile-redundant-response";
        group.innerHTML = `<p class="section-kicker">RESPUESTA DE ENVIDO</p>`;

        const pair = document.createElement("div");
        pair.className = "decision-pair";

        const btnQuiero = document.createElement("button");
        btnQuiero.type = "button";
        btnQuiero.className = "decision-btn is-accept-gold";
        btnQuiero.disabled = deshabilitado;
        btnQuiero.innerHTML = `<strong>¡Quiero!</strong><small>Comparar tantos</small>`;
        btnQuiero.addEventListener("click", () => {
            cerrarDrawersMovil();
            onResponderEnvido("aceptar");
        });

        const btnNoQuiero = document.createElement("button");
        btnNoQuiero.type = "button";
        btnNoQuiero.className = "decision-btn is-reject";
        btnNoQuiero.disabled = deshabilitado;
        btnNoQuiero.innerHTML = `<strong>No quiero</strong><small>Ceder los tantos</small>`;
        btnNoQuiero.addEventListener("click", () => {
            cerrarDrawersMovil();
            onResponderEnvido("rechazar");
        });

        pair.appendChild(btnQuiero);
        pair.appendChild(btnNoQuiero);
        group.appendChild(pair);
        elCalls.appendChild(group);

        if (subidas.length > 0) {
            const subGroup = document.createElement("div");
            subGroup.className = "call-group";
            subGroup.innerHTML = `<p class="section-kicker">REDOBLAR LOS TANTOS</p>`;
            subGroup.appendChild(crearFilaEnvido(subidas, (tipo) => onResponderEnvido("subir", tipo)));
            elCalls.appendChild(subGroup);
        }
        return;
    }

    // 2. RESPUESTA DE TRUCO
    if (juego.estadoTruco.pendiente && juego.estadoTruco.equipoQueDebeResponder === "A") {
        const nivel = juego.estadoTruco.nivel;
        const puedeSubirTrucoResp = nivel < 3;
        const nombresSubida = { 1: "¡Quiero retruco!", 2: "¡Quiero vale cuatro!" };
        const etiquetaSubidaMovil = { 1: "Retruco", 2: "Vale cuatro" };

        if (puedeSubirTrucoResp) {
            // Truco o Retruco -> 3 opciones directas sin desplegable: Quiero, No quiero y Retruco / Vale cuatro
            configurarBarraMovil({
                apilado: true,
                gridClase: "is-grid-3",
                accionPrincipal: {
                    texto: "Quiero",
                    clase: "is-green",
                    onClick: () => onResponderTruco("aceptar")
                },
                accionRechazo: {
                    texto: "No quiero",
                    onClick: () => onResponderTruco("rechazar")
                },
                accionSubida: {
                    texto: etiquetaSubidaMovil[nivel],
                    clase: "is-raise-truco",
                    onClick: () => onResponderTruco("subir")
                },
                mostrarDesplegable: false
            });
        } else {
            // Vale cuatro -> 2 opciones directas sin desplegable: Quiero y No quiero
            configurarBarraMovil({
                apilado: true,
                gridClase: "is-grid-2",
                accionPrincipal: {
                    texto: "Quiero",
                    clase: "is-green",
                    onClick: () => onResponderTruco("aceptar")
                },
                accionRechazo: {
                    texto: "No quiero",
                    onClick: () => onResponderTruco("rechazar")
                },
                mostrarDesplegable: false
            });
        }

        const group = document.createElement("div");
        group.className = "call-group";
        group.innerHTML = `<p class="section-kicker">RESPUESTA DE TRUCO</p>`;

        const pair = document.createElement("div");
        pair.className = "decision-pair";

        const btnQuiero = document.createElement("button");
        btnQuiero.type = "button";
        btnQuiero.className = "decision-btn is-accept-green";
        btnQuiero.disabled = deshabilitado;
        btnQuiero.innerHTML = `<strong>¡Quiero!</strong><small>Jugar por ${nivel + 1} tantos</small>`;
        btnQuiero.addEventListener("click", () => {
            cerrarDrawersMovil();
            onResponderTruco("aceptar");
        });

        const btnNoQuiero = document.createElement("button");
        btnNoQuiero.type = "button";
        btnNoQuiero.className = "decision-btn is-reject";
        btnNoQuiero.disabled = deshabilitado;
        btnNoQuiero.innerHTML = `<strong>No quiero</strong><small>Ceder ${nivel} ${nivel === 1 ? "tanto" : "tantos"}</small>`;
        btnNoQuiero.addEventListener("click", () => {
            cerrarDrawersMovil();
            onResponderTruco("rechazar");
        });

        pair.appendChild(btnQuiero);
        pair.appendChild(btnNoQuiero);
        group.appendChild(pair);

        if (puedeSubirTrucoResp) {
            group.appendChild(crearBotonCanto({
                titulo: nombresSubida[nivel],
                subtitulo: `Redoblar la apuesta a ${nivel + 2} tantos`,
                variante: "call-raise-truco",
                icono: "icon-truco.svg",
                habilitado: true,
                onClick: () => onResponderTruco("subir")
            }));
        }
        elCalls.appendChild(group);

        if (nivel === 1 && juego.resultadosBazas.length === 0 && !juego.estadoEnvido.jugado) {
            const envGroup = document.createElement("div");
            envGroup.className = "call-group";
            envGroup.innerHTML = `<p class="section-kicker">EL ENVIDO ESTÁ PRIMERO</p>`;
            envGroup.appendChild(crearFilaEnvido([
                { tipo: "ENVIDO", titulo: "Envido", sub: "2 pts" },
                { tipo: "REAL_ENVIDO", titulo: "Real", sub: "3 pts" },
                { tipo: "FALTA_ENVIDO", titulo: "Falta", sub: "Falta" }
            ], (tipo) => onCantarEnvido(tipo)));
            elCalls.appendChild(envGroup);
        }
        return;
    }

    // 3. TURNO NORMAL DEL JUGADOR O ESPERA
    const puedeCantarEnvido =
        esTurnoHumano &&
        juego.resultadosBazas.length === 0 &&
        !juego.estadoEnvido.jugado &&
        !juego.estadoEnvido.pendiente &&
        !juego.estadoTruco.pendiente;

    const puedeSubirTruco =
        esTurnoHumano &&
        !juego.estadoTruco.pendiente &&
        !juego.estadoEnvido.pendiente &&
        (juego.estadoTruco.nivel === 0 || juego.estadoTruco.equipoQuePuedeSubir === "A");

    if (puedeCantarEnvido) {
        // En 1ra vuelta con envido disponible hay más de una opción -> solo desplegable "Cantos"
        configurarBarraMovil({
            apilado: false,
            gridClase: "",
            mostrarDesplegable: true,
            textoDesplegable: "Cantos",
            claseDesplegable: "",
            tituloDrawer: "Cantos"
        });
    } else if (puedeSubirTruco) {
        // Ya pasó el envido (o 2da/3ra vuelta): única opción real -> botón directo sin desplegable
        const botonesTrucoMovil = {
            0: { texto: "Truco", clase: "is-green" },
            1: { texto: "Retruco", clase: "is-raise-truco" },
            2: { texto: "Vale cuatro", clase: "is-raise-truco" }
        };
        const btnTruco = botonesTrucoMovil[juego.estadoTruco.nivel];
        configurarBarraMovil({
            apilado: false,
            gridClase: "",
            accionPrincipal: btnTruco
                ? {
                    texto: btnTruco.texto,
                    clase: btnTruco.clase,
                    onClick: () => onCantarTruco()
                }
                : null,
            mostrarDesplegable: false
        });
    } else {
        // Turno de Carpincho o sin cantos disponibles -> barra limpia sin desplegable
        configurarBarraMovil({
            apilado: false,
            gridClase: "",
            mostrarDesplegable: false
        });
    }

    if (puedeCantarEnvido) {
        const envGroup = document.createElement("div");
        envGroup.className = "call-group";
        envGroup.innerHTML = `<p class="section-kicker">CANTAR TANTOS (1ª VUELTA)</p>`;
        envGroup.appendChild(crearFilaEnvido([
            { tipo: "ENVIDO", titulo: "Envido", sub: "2 pts" },
            { tipo: "REAL_ENVIDO", titulo: "Real", sub: "3 pts" },
            { tipo: "FALTA_ENVIDO", titulo: "Falta", sub: "Falta" }
        ], (tipo) => onCantarEnvido(tipo)));
        elCalls.appendChild(envGroup);
    }

    const trucoGroup = document.createElement("div");
    trucoGroup.className = "call-group";
    trucoGroup.innerHTML = `<p class="section-kicker">APUESTA DE LA MANO</p>`;

    const infoTruco = {
        0: { titulo: "Cantar Truco", sub: "Subir el valor de la mano a 2 tantos", variante: "call-green" },
        1: { titulo: "Cantar Retruco", sub: "Subir el valor de la mano a 3 tantos", variante: "call-raise-truco" },
        2: { titulo: "Cantar Vale cuatro", sub: "Subir el valor de la mano a 4 tantos", variante: "call-raise-truco" }
    };

    if (puedeSubirTruco && infoTruco[juego.estadoTruco.nivel]) {
        const item = infoTruco[juego.estadoTruco.nivel];
        trucoGroup.appendChild(crearBotonCanto({
            titulo: item.titulo,
            subtitulo: item.sub,
            variante: item.variante,
            icono: "icon-truco.svg",
            habilitado: true,
            onClick: () => onCantarTruco()
        }));
    } else {
        let tituloInfo = "Esperando jugada";
        let descInfo = "Jugá una carta de tu mano o aguardá el turno de Carpincho.";
        if (juego.estadoTruco.nivel >= 3) {
            tituloInfo = "Vale cuatro en juego";
            descInfo = "La mano ya alcanzó su apuesta máxima (4 tantos).";
        } else if (juego.estadoTruco.nivel > 0 && juego.estadoTruco.equipoQuePuedeSubir === "B") {
            const nombreNivel = juego.estadoTruco.nivel === 1 ? "Truco" : "Retruco";
            tituloInfo = `${nombreNivel} querido`;
            descInfo = "Solo Carpincho tiene el turno para subir la apuesta.";
        } else if (!esTurnoHumano) {
            tituloInfo = "Turno de Carpincho";
            descInfo = "Podrás cantar cuando vuelva a ser tu turno.";
        }
        trucoGroup.insertAdjacentHTML("beforeend", `
            <div class="status-info-card">
                <strong>${tituloInfo}</strong>
                <span>${descInfo}</span>
            </div>
        `);
    }

    elCalls.appendChild(trucoGroup);
}

function renderBotonMazo() {
    let costoMazo = juego.estadoTruco.pendiente
        ? juego.estadoTruco.nivel
        : juego.estadoTruco.nivel + 1;
    if (juego.resultadosBazas.length === 0 && !juego.estadoEnvido.jugado && !juego.estadoEnvido.pendiente) {
        costoMazo += 1;
    }
    elFoldButton.innerHTML = `<span><img src="../src/img/assets/icon-flag.svg" alt="">Irse al mazo</span><small>Cede <b>${costoMazo}</b> ${costoMazo === 1 ? "tanto" : "tantos"}</small>`;
    elFoldButton.disabled = estaBloqueadaInteraccion() || juego.partidaTerminada || juego.estadoEnvido.pendiente;
}

/* ================= ACCIONES DEL JUGADOR ================= */
function onJugarCarta(carta) {
    const res = juego.jugarCarta(HUMANO_ID, carta.id);
    if (res.error) return;
    ultimaCartaJugadaHumano = carta;
    mesaVisual.push({ jugadorId: HUMANO_ID, carta });
    registrarEventoMano(`Jugaste ${formatearCarta(carta)}`);
    if (res.rondaTerminada) {
        cartasVisiblesHumano = cartasVisiblesHumano.filter(c => c.id !== carta.id);
        cerrarRondaVisual(res.ganadorRonda, res.puntosGanados);
        return;
    }
    sincronizarCartasVisibles();
    render();
    verificarTurnoBot();
}

function onCantarTruco() {
    const res = juego.cantarTruco(HUMANO_ID);
    if (res.error) return;
    rondaStats.humanoCantoTruco = true;
    registrarAprendizajeRival(juego, { tipo: "RIVAL_CANTO_TRUCO" });
    const nombres = { 1: "¡Truco!", 2: "¡Retruco!", 3: "¡Vale cuatro!" };
    const frase = nombres[juego.estadoTruco.nivel];
    registrarEventoMano(`Cantaste ${frase}`);
    mostrarMensaje(`Cantaste ${frase}`);
    render();
    verificarTurnoBot();
}

function onResponderTruco(accion) {
    registrarAprendizajeRival(juego, { tipo: "RIVAL_RESPONDIO_TRUCO", accion });
    if (accion === "subir") {
        rondaStats.humanoCantoTruco = true;
    }
    const res = juego.responderTruco(HUMANO_ID, accion);
    if (res.error) return;
    if (accion === "rechazar") {
        registrarEventoMano("Dijiste no quiero al truco");
        cerrarRondaVisual(res.ganadorRonda, res.puntosGanados, "Dijiste no quiero");
        return;
    }
    const msg = accion === "aceptar" ? "Dijiste quiero" : "Subiste el canto";
    registrarEventoMano(msg);
    mostrarMensaje(msg);
    render();
    verificarTurnoBot();
}

function onCantarEnvido(tipoCanto) {
    const res = juego.cantarEnvido(HUMANO_ID, tipoCanto);
    if (res.error) return;
    rondaStats.humanoCantoEnvido = true;
    registrarAprendizajeRival(juego, { tipo: "RIVAL_CANTO_ENVIDO" });
    const sufijo = juego.trucoEnSuspenso ? " (está primero)" : "";
    const msg = `Cantaste ${NOMBRES_CANTO_ENVIDO[tipoCanto]}${sufijo}`;
    registrarEventoMano(msg);
    mostrarMensaje(msg);
    render();
    verificarTurnoBot();
}

function onResponderEnvido(accion, nuevoCanto = null) {
    const cadenaCantos = [...juego.estadoEnvido.cantos];
    const eraManoHumano = juego.obtenerEquipoMano() === "A";
    const tantosHumano = calcularEnvido(juego.obtenerCartasInicialesJugador(HUMANO_ID));
    const tantosBot = calcularEnvido(juego.obtenerCartasInicialesJugador(BOT_ID));
    registrarAprendizajeRival(juego, { tipo: "RIVAL_RESPONDIO_ENVIDO", accion });
    if (accion === "subir") {
        rondaStats.humanoCantoEnvido = true;
    }
    const res = juego.responderEnvido(HUMANO_ID, accion, nuevoCanto);
    if (res.error) return;
    if (!res.envidoResuelto) {
        const msg = `Subiste a ${NOMBRES_CANTO_ENVIDO[nuevoCanto]}`;
        registrarEventoMano(msg);
        mostrarMensaje(msg);
        render();
        verificarTurnoBot();
    } else if (accion === "rechazar") {
        if (juego.partidaTerminada && guardarPartidaEnHistorial) {
            guardarPartidaEnHistorial(juego, true);
        }
        elRivalStatus.textContent = "Esperando";
        registrarEventoMano(`No quisiste el envido (Carpincho +${res.puntosGanados})`);
        mostrarMensaje(`No quisiste · Carpincho suma ${res.puntosGanados}`);
        render();
        verificarTurnoBot();
    } else {
        tantosEnvidoReveladosHumano = tantosHumano;
        registrarAprendizajeRival(juego, {
            tipo: "SHOWDOWN_ENVIDO",
            cantoRival: rondaStats.humanoCantoEnvido,
            tantosRival: tantosHumano
        });
        if (juego.partidaTerminada && guardarPartidaEnHistorial) {
            guardarPartidaEnHistorial(juego, true);
        }
        const quien = res.ganador === "A" ? "Ganaste el envido" : "Ganó Carpincho";
        elRivalStatus.textContent = "Esperando";
        registrarEventoMano(`Envido: ${tantosHumano} vs ${tantosBot} · ${quien} (+${res.puntosGanados})`);
        mostrarMensaje(`Vos: ${tantosHumano} · Carpincho: ${tantosBot} · ${quien} (+${res.puntosGanados})`);
        render();
        abrirModalEnvido({
            ganador: res.ganador,
            tantosHumano,
            tantosBot,
            puntosGanados: res.puntosGanados,
            cadenaCantos,
            eraManoHumano
        });
    }
}

elFoldButton.addEventListener("click", () => {
    cerrarDrawersMovil();
    registrarAprendizajeRival(juego, { tipo: "RIVAL_AL_MAZO" });
    const res = juego.irseAlMazo(HUMANO_ID);
    if (res.error) return;
    registrarEventoMano("Te fuiste al mazo");
    cerrarRondaVisual(res.ganadorRonda, res.puntosGanados, "Te fuiste al mazo");
});

/* ================= TURNO DEL BOT ================= */
function verificarTurnoBot() {
    if (juego.partidaTerminada || modalEnvidoAbierto || modalDificultadAbierto) return;
    const debeResponderBot =
        (juego.estadoEnvido.pendiente && juego.estadoEnvido.equipoQueDebeResponder === "B") ||
        (juego.estadoTruco.pendiente && juego.estadoTruco.equipoQueDebeResponder === "B");
    const esTurnoBot =
        !juego.estadoEnvido.pendiente &&
        !juego.estadoTruco.pendiente &&
        juego.obtenerJugadorTurno().id === BOT_ID;
    if (!debeResponderBot && !esTurnoBot) return;
    bloqueadoPorAnimacion = true;
    elRivalStatus.textContent = "Pensando...";
    render();

    setTimeout(() => {
        bloqueadoPorAnimacion = false;
        const bot = juego.obtenerJugador(BOT_ID);
        const tantosHumano = calcularEnvido(juego.obtenerCartasInicialesJugador(HUMANO_ID));
        const tantosBot = calcularEnvido(juego.obtenerCartasInicialesJugador(BOT_ID));
        const cartasBotAntes = [...bot.cartas];
        const cadenaCantosAntes = [...juego.estadoEnvido.cantos];
        const eraManoHumano = juego.obtenerEquipoMano() === "A";

        // Contexto de la baza actual antes de que tire el Bot
        const indiceBazaActual = juego.resultadosBazas.length;
        const jugadasEnEstaBaza = mesaVisual.slice(indiceBazaActual * 2);
        const cartaHumanoEnEstaBaza =
            jugadasEnEstaBaza.length === 1 && jugadasEnEstaBaza[0].jugadorId === HUMANO_ID
                ? jugadasEnEstaBaza[0].carta
                : null;

        const ejecucion = ejecutarTurnoBot(juego, BOT_ID);
        if (!ejecucion) {
            render();
            return;
        }
        const { decision, resultado } = ejecucion;

        if (decision.tipo === "JUGAR_CARTA") {
            const cartaTirada = cartasBotAntes.find(c => c.id === decision.cartaId);
            if (cartaTirada) {
                mesaVisual.push({ jugadorId: BOT_ID, carta: cartaTirada });
                const txtCarta = `Jugó ${formatearCarta(cartaTirada)}`;
                elRivalStatus.textContent = txtCarta;
                registrarEventoMano(`Carpincho ${txtCarta.toLowerCase()}`);
            }

            // Primero chequear momentos épicos (Macho vs Hembra, 3ra baza, etc.)
            const fraseEpica = detectarMomentoEpico(
                cartaTirada,
                cartaHumanoEnEstaBaza,
                indiceBazaActual,
                resultado.rondaTerminada,
                resultado.ganadorRonda
            );

            if (fraseEpica) {
                mostrarGloboCarpincho(fraseEpica, "banter", 4100);
            } else {
                const charlaPicara = generarCharlaNormalCarpincho();
                if (charlaPicara) {
                    mostrarGloboCarpincho(charlaPicara, "banter", 3400);
                }
            }

            if (resultado.rondaTerminada) {
                cartasVisiblesBotCount = Math.max(0, cartasVisiblesBotCount - 1);
                cerrarRondaVisual(resultado.ganadorRonda, resultado.puntosGanados);
                return;
            }
        } else if (decision.tipo === "CANTAR_ENVIDO") {
            const txt = NOMBRES_CANTO_ENVIDO[decision.tipoCanto];
            const claveFrase = `CANTAR_${decision.tipoCanto}`;
            elRivalStatus.textContent = "Esperando";
            mostrarGloboCarpincho(obtenerFraseAccionCarpincho(claveFrase), "envido", 3300);
            mostrarMensaje(`Carpincho cantó ${txt}`);
            registrarEventoMano(`Carpincho cantó ${txt}`);
        } else if (decision.tipo === "RESPONDER_ENVIDO") {
            if (decision.accion === "aceptar") {
                tantosEnvidoReveladosHumano = tantosHumano;
                registrarAprendizajeRival(juego, {
                    tipo: "SHOWDOWN_ENVIDO",
                    cantoRival: rondaStats.humanoCantoEnvido,
                    tantosRival: tantosHumano
                });
                if (juego.partidaTerminada && guardarPartidaEnHistorial) {
                    guardarPartidaEnHistorial(juego, true);
                }
                const quien = resultado.ganador === "A" ? "Ganaste vos" : "Ganó Carpincho";
                elRivalStatus.textContent = "Esperando";
                mostrarGloboCarpincho(obtenerFraseAccionCarpincho("ACEPTAR_ENVIDO"), "envido", 3200);
                mostrarMensaje(`Quiero · Vos: ${tantosHumano} · Carpincho: ${tantosBot} · ${quien} (+${resultado.puntosGanados})`);
                registrarEventoMano(`Envido: ${tantosHumano} vs ${tantosBot} · ${quien} (+${resultado.puntosGanados})`);
                sincronizarCartasVisibles();
                render();
                abrirModalEnvido({
                    ganador: resultado.ganador,
                    tantosHumano,
                    tantosBot,
                    puntosGanados: resultado.puntosGanados,
                    cadenaCantos: cadenaCantosAntes,
                    eraManoHumano
                });
                return;
            } else if (decision.accion === "rechazar") {
                if (juego.partidaTerminada && guardarPartidaEnHistorial) {
                    guardarPartidaEnHistorial(juego, true);
                }
                elRivalStatus.textContent = "Esperando";
                const claveRechazo = cadenaCantosAntes.length > 1 ? "RECHAZAR_ENVIDO_SUBIDO" : "RECHAZAR_ENVIDO";
                mostrarGloboCarpincho(obtenerFraseAccionCarpincho(claveRechazo), "reject", 3500);
                mostrarMensaje(`Carpincho no quiso (+${resultado.puntosGanados})`);
                registrarEventoMano(`Carpincho no quiso el envido (+${resultado.puntosGanados})`);
                bloqueadoPorAnimacion = true;
                sincronizarCartasVisibles();
                render();
                setTimeout(() => {
                    bloqueadoPorAnimacion = false;
                    render();
                    verificarTurnoBot();
                }, 1300);
                return;
            } else {
                const txt = NOMBRES_CANTO_ENVIDO[decision.nuevoCanto];
                const mapaSubida = {
                    ENVIDO: "SUBIR_ENVIDO_ENVIDO",
                    REAL_ENVIDO: "SUBIR_ENVIDO_REAL",
                    FALTA_ENVIDO: "SUBIR_ENVIDO_FALTA"
                };
                elRivalStatus.textContent = "Esperando";
                mostrarGloboCarpincho(obtenerFraseAccionCarpincho(mapaSubida[decision.nuevoCanto]), "envido", 3300);
                mostrarMensaje(`Carpincho subió a ${txt}`);
                registrarEventoMano(`Carpincho subió a ${txt}`);
            }
        } else if (decision.tipo === "CANTAR_TRUCO") {
            const nombres = { 1: "¡Truco!", 2: "¡Retruco!", 3: "¡Vale cuatro!" };
            const nivelActual = juego.estadoTruco.nivel;
            const frase = nombres[nivelActual];
            elRivalStatus.textContent = "Esperando";
            mostrarGloboCarpincho(obtenerFraseAccionCarpincho(`CANTAR_TRUCO_${nivelActual}`), "truco", 3300);
            mostrarMensaje(`Carpincho cantó ${frase}`);
            registrarEventoMano(`Carpincho cantó ${frase}`);
        } else if (decision.tipo === "RESPONDER_TRUCO") {
            if (decision.accion === "rechazar") {
                elRivalStatus.textContent = "Esperando";
                mostrarGloboCarpincho(obtenerFraseAccionCarpincho("RECHAZAR_TRUCO"), "reject", 3300);
                registrarEventoMano("Carpincho no quiso el truco");
                cerrarRondaVisual(resultado.ganadorRonda, resultado.puntosGanados, "Carpincho no quiso");
                return;
            } else if (decision.accion === "aceptar") {
                elRivalStatus.textContent = "Esperando";
                mostrarGloboCarpincho(obtenerFraseAccionCarpincho("ACEPTAR_TRUCO"), "truco", 3200);
                mostrarMensaje("Carpincho aceptó el truco");
                registrarEventoMano("Carpincho dijo quiero");
            } else {
                const nombres = { 2: "¡Quiero retruco!", 3: "¡Quiero vale cuatro!" };
                const nivelActual = juego.estadoTruco.nivel;
                const frase = nombres[nivelActual];
                elRivalStatus.textContent = "Esperando";
                mostrarGloboCarpincho(obtenerFraseAccionCarpincho(`CANTAR_TRUCO_${nivelActual}`), "truco", 3300);
                mostrarMensaje(`Carpincho dijo ${frase}`);
                registrarEventoMano(`Carpincho dijo ${frase}`);
            }
        } else if (decision.tipo === "IRSE_AL_MAZO") {
            elRivalStatus.textContent = "Esperando";
            mostrarGloboCarpincho(obtenerFraseAccionCarpincho("IRSE_AL_MAZO"), "reject", 3300);
            registrarEventoMano("Carpincho se fue al mazo");
            cerrarRondaVisual(resultado.ganadorRonda, resultado.puntosGanados, "Carpincho se fue al mazo");
            return;
        }
        sincronizarCartasVisibles();
        render();
        verificarTurnoBot();
    }, 750);
}

function cerrarRondaVisual(ganadorEquipo, puntos, motivo = "") {
    if (rondaStats.humanoCantoTruco && !motivo) {
        registrarAprendizajeRival(juego, {
            tipo: "SHOWDOWN_TRUCO",
            cantoRival: true,
            cartasRival: rondaStats.cartasInicialesHumano
        });
    }
    if (juego.partidaTerminada && guardarPartidaEnHistorial) {
        guardarPartidaEnHistorial(juego, true);
    }

    bloqueadoPorAnimacion = true;
    const textoGanador = ganadorEquipo === "A" ? "Ganaste la mano" : "Carpincho ganó la mano";
    const prefijo = motivo ? `${motivo} · ` : "";
    mostrarMensaje(`${prefijo}${textoGanador} (+${puntos} ${puntos === 1 ? "tanto" : "tantos"})`);
    render();
    setTimeout(() => {
        bloqueadoPorAnimacion = false;
        numeroMano += 1;
        mesaVisual = [];
        limpiarHistorialMano();
        animarReparto = true;
        sincronizarCartasVisibles();
        prepararTrackingNuevaRonda();
        if (!juego.partidaTerminada) {
            elRivalStatus.textContent = "Esperando";
            mostrarMensaje("");
        }
        render();
        verificarTurnoBot();
    }, 1850);
}

inicializarEventosDificultad();
inicializarEventosMovil();
actualizarUIBadgesDificultad();
marcarOpcionModal(dificultadActual);
limpiarHistorialMano();
render();