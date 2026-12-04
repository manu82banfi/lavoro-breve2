
const PRESS_URL = "./data/presse.json";
const MOLD_URL = "./data/stampi.json";

let presses = [];
let molds = [];

const pressSelects = [
  document.getElementById("press-100"),
  document.getElementById("press-200"),
  document.getElementById("press-400")
];

const moldInput = document.getElementById("mold-number");
const form = document.getElementById("check-form");
const resultSection = document.getElementById("result-section");
const resultContent = document.getElementById("result-content");
const dataStatus = document.getElementById("data-status");
const checkButton = document.getElementById("check-button");

// Protegge i dati prima di inserirli nell'HTML.
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function siNo(value) {
  return value === true ? "Sì" : "No";
}

// Determina la campata dal numero della pressa.
function determinaCampata(numero) {
  const match = String(numero).match(/\d+/);

  if (!match) return null;

  const valore = Number(match[0]);

  if (valore >= 100 && valore <= 199) return "100";
  if (valore >= 200 && valore <= 399) return "200";
  if (valore >= 400 && valore <= 499) return "400";

  return null;
}

// Quando si seleziona una pressa, azzera gli altri menu.
pressSelects.forEach(select => {
  select.addEventListener("change", () => {
    if (select.value !== "") {
      pressSelects.forEach(otherSelect => {
        if (otherSelect !== select) {
          otherSelect.value = "";
        }
      });
    }
  });
});

function mostraErrore(message) {
  resultSection.classList.remove("hidden");

  resultContent.innerHTML = `
    <div class="message error">${escapeHTML(message)}</div>
  `;
}

async function caricaDati() {
  checkButton.disabled = true;

  try {
    const [pressResponse, moldResponse] = await Promise.all([
      fetch(PRESS_URL, { cache: "no-store" }),
      fetch(MOLD_URL, { cache: "no-store" })
    ]);

    if (!pressResponse.ok || !moldResponse.ok) {
      throw new Error("Impossibile leggere i file JSON.");
    }

    const pressData = await pressResponse.json();
    const moldData = await moldResponse.json();

    if (!Array.isArray(pressData) || !Array.isArray(moldData)) {
      throw new Error("La struttura dei file JSON non è corretta.");
    }

    presses = pressData;
    molds = moldData;

    if (presses.length === 0) {
      throw new Error("Non sono presenti presse nel file JSON.");
    }

    // Svuota i tre menu e prepara le opzioni iniziali.
    pressSelects.forEach((select, index) => {
      const labels = [
        "Campata 100",
        "Campata 200-300",
        "Campata 400"
      ];

      select.innerHTML = `
        <option value="">${labels[index]}</option>
      `;
    });

    // Inserisce ogni pressa nella propria campata.
    presses.forEach((press, index) => {
      const campata = determinaCampata(press.numero);

      let selectIndex;

      if (campata === "100") selectIndex = 0;
      else if (campata === "200") selectIndex = 1;
      else if (campata === "400") selectIndex = 2;
      else return;

      const option = document.createElement("option");

      // L'indice identifica la pressa nell'array originale.
      option.value = String(index);
      option.textContent = `Pressa ${press.numero}`;

      pressSelects[selectIndex].appendChild(option);
    });

    const presseNonClassificate = presses.filter(
      press => determinaCampata(press.numero) === null
    ).length;

    dataStatus.textContent =
      `Dati caricati: ${presses.length} presse e ${molds.length} stampi.` +
      (presseNonClassificate > 0
        ? ` ${presseNonClassificate} presse non assegnate a una campata.`
        : "");

    checkButton.disabled = false;

    // Posiziona il cursore sul numero stampo.
    moldInput.focus();

  } catch (error) {
    console.error(error);

    dataStatus.textContent =
      "Errore nel caricamento dei dati. Controlla i file JSON.";
  }
}

function aggiungiInformazione(label, value) {
  return `
    <div class="info-item">
      <span class="info-label">${escapeHTML(label)}</span>
      <span class="info-value">${escapeHTML(value)}</span>
    </div>
  `;
}

function aggiungiControllo(testo, tipo) {
  const simboli = {
    ok: "✓",
    fail: "✕",
    warning: "⚠",
    info: "•"
  };

  return `
    <li class="check-${tipo}">
      ${simboli[tipo]} ${escapeHTML(testo)}
    </li>
  `;
}

function eseguiVerifica(press, mold) {
  const incompatibilita = [];
  const avvisi = [];
  const controlli = [];

  // ROBOT: requisito obbligatorio.
  if (mold.robot === true && press.robot !== true) {
    incompatibilita.push(
      "Lo stampo richiede il robot, ma la pressa non ne è provvista."
    );

    controlli.push(
      aggiungiControllo("Robot: non disponibile sulla pressa", "fail")
    );
  } else {
    controlli.push(
      aggiungiControllo("Robot: compatibile", "ok")
    );
  }

  // CESOIA: requisito obbligatorio.
  if (mold.cesoia === true && press.cesoia !== true) {
    incompatibilita.push(
      "Lo stampo richiede la cesoia, ma il robot della pressa non ne è provvista."
    );

    controlli.push(
      aggiungiControllo("Cesoia: non disponibile sulla pressa", "fail")
    );
  } else {
    controlli.push(
      aggiungiControllo("Cesoia: compatibile", "ok")
    );
  }

  // PRESA IN FISSA: requisito obbligatorio.
  if (mold.presa_fissa === true && press.presa_fissa !== true) {
    incompatibilita.push(
      "Lo stampo richiede la presa in fissa, ma il robot della pressa non lo permette."
    );

    controlli.push(
      aggiungiControllo("Presa in fissa: non disponibile", "fail")
    );
  } else {
    controlli.push(
      aggiungiControllo("Presa in fissa: compatibile", "ok")
    );
  }

  // OLIO: genera un avviso, non un'incompatibilità.
  if (mold.olio === true && press.olio !== true) {
    avvisi.push(
      "Lo stampo richiede l'olio, ma la pressa non ne è provvista. Verificare se è possibile montare lo stampo su una pressa con martinetti integrati."
    );

    controlli.push(
      aggiungiControllo("Olio: da verificare", "warning")
    );
  } else {
    controlli.push(
      aggiungiControllo("Olio: disponibile o non necessario", "ok")
    );
  }

  // ACQUA: genera un avviso, non un'incompatibilità.
  if (mold.acqua === true && press.dosatore !== true) {
    avvisi.push(
      "L'articolo richiede acqua, il nastrino della pressa non dispone di dosatore automatico. Verificare la possibilità di utilizzo su pressa che ne è provvista."
    );

    controlli.push(
      aggiungiControllo("Acqua / dosatore: da verificare", "warning")
    );
  } else {
    controlli.push(
      aggiungiControllo("Acqua / dosatore: disponibile o non necessario", "ok")
    );
  }

  // MARTINETTI: quantità insufficiente = avviso.
  const martinettiRichiesti = Number(mold.martinetti) || 0;
  const martinettiDisponibili = Number(press.martinetti) || 0;

  if (martinettiRichiesti > martinettiDisponibili) {
    avvisi.push(
      `Lo stampo richiede ${martinettiRichiesti} martinetti, mentre la pressa ne dispone di ${martinettiDisponibili}. Verificare se è possibile il montaggio.`
    );

    controlli.push(
      aggiungiControllo("Martinetti: quantità da verificare", "warning")
    );
  } else {
    controlli.push(
      aggiungiControllo("Martinetti: quantità sufficiente", "ok")
    );
  }

  // STAMPI GEMELLI: solo richiesta di controllo.
  const gemelli = Array.isArray(mold.stampi_gemelli)
    ? mold.stampi_gemelli
    : [];

  if (gemelli.length > 0) {
    avvisi.push(
      `Lo stampo ha stampi gemelli (${gemelli.join(", ")}). Verificare se sono già presenti su altre presse.`
    );

    controlli.push(
      aggiungiControllo("Stampi gemelli: controllo necessario", "warning")
    );
  } else {
    controlli.push(
      aggiungiControllo("Stampi gemelli: nessuno indicato", "ok")
    );
  }

  return {
    compatibile: incompatibilita.length === 0,
    incompatibilita,
    avvisi,
    controlli
  };
}

function mostraRisultato(press, mold, result) {
  resultSection.classList.remove("hidden");

  const statusClass = result.compatibile
    ? "status-compatible"
    : "status-incompatible";

  const statusText = result.compatibile
    ? "STAMPO COMPATIBILE"
    : "STAMPO NON COMPATIBILE";

  // PRIMA: esito generale.
  let html = `
    <div class="result-status ${statusClass}">
      ${statusText}
    </div>
  `;

  // SUBITO DOPO: tutte le incompatibilità e tutti gli avvisi.
  if (
    result.incompatibilita.length > 0 ||
    result.avvisi.length > 0
  ) {
    html += `<div class="result-messages">`;

    result.incompatibilita.forEach(message => {
      html += `
        <div class="message error">
          ${escapeHTML(message)}
        </div>
      `;
    });

    result.avvisi.forEach(message => {
      html += `
        <div class="message warning">
          ${escapeHTML(message)}
        </div>
      `;
    });

    html += `</div>`;
  }

  // SOTTO: controlli dettagliati.
  html += `
    <div class="result-block">
      <h3>Controlli di compatibilità</h3>
      <ul class="check-list">
        ${result.controlli.join("")}
      </ul>
    </div>
  `;

  // Informazioni dello stampo.
  html += `
    <div class="result-block">
      <h3>Informazioni stampo</h3>

      <div class="info-grid">
        ${aggiungiInformazione("Numero stampo", mold.numero)}
        ${aggiungiInformazione("Versioni macchina", siNo(mold.versioni_macchina))}
        ${aggiungiInformazione("Versioni officina", siNo(mold.versioni_officina))}
        ${aggiungiInformazione("Olio richiesto", siNo(mold.olio))}
        ${aggiungiInformazione("Acqua richiesta", siNo(mold.acqua))}
        ${aggiungiInformazione("Martinetti richiesti", mold.martinetti)}
        ${aggiungiInformazione("Presa in fissa", siNo(mold.presa_fissa))}
        ${aggiungiInformazione("Robot richiesto", siNo(mold.robot))}
        ${aggiungiInformazione("Cesoia richiesta", siNo(mold.cesoia))}
        ${aggiungiInformazione(
          "Stampi gemelli",
          mold.stampi_gemelli?.length
            ? mold.stampi_gemelli.join(", ")
            : "Nessuno"
        )}
      </div>
    </div>
  `;

  // Informazioni della pressa.
  html += `
    <div class="result-block">
      <h3>Informazioni pressa ${escapeHTML(press.numero)}</h3>

      <div class="info-grid">
        ${aggiungiInformazione(
          "Tonnellaggio",
          press.tonnellaggio != null
            ? `${press.tonnellaggio} t`
            : "Non indicato"
        )}
        ${aggiungiInformazione("Robot", siNo(press.robot))}
        ${aggiungiInformazione("Olio", siNo(press.olio))}
        ${aggiungiInformazione("Dosatore", siNo(press.dosatore))}
        ${aggiungiInformazione("Martinetti", press.martinetti)}
        ${aggiungiInformazione("Presa in fissa", siNo(press.presa_fissa))}
        ${aggiungiInformazione("Nastrino", siNo(press.nastrino))}
        ${aggiungiInformazione("Cesoia", siNo(press.cesoia))}
        ${aggiungiInformazione(
          "Caratteristiche particolari",
          press.caratteristiche_particolari || "Nessuna"
        )}
      </div>
    </div>
  `;

  resultContent.innerHTML = html;
}

// Verifica quando viene premuto il pulsante.
form.addEventListener("submit", event => {
  event.preventDefault();

  // Recupera l'unica pressa selezionata nei tre menu.
  const selectedValues = pressSelects
    .map(select => select.value)
    .filter(value => value !== "");

  if (selectedValues.length === 0) {
    mostraErrore("Seleziona una pressa in una delle tre campate.");
    return;
  }

  if (selectedValues.length > 1) {
    mostraErrore("Seleziona una sola pressa.");
    return;
  }

  const moldNumber = moldInput.value.trim().toUpperCase();

  if (!moldNumber) {
    mostraErrore("Inserisci il numero dello stampo.");
    moldInput.focus();
    return;
  }

  const press = presses[Number(selectedValues[0])];

  const mold = molds.find(item =>
    String(item.numero).trim().toUpperCase() === moldNumber
  );

  if (!mold) {
    mostraErrore(
      `Lo stampo ${moldNumber} non è presente nel file stampi.json.`
    );
    return;
  }

  const result = eseguiVerifica(press, mold);

  mostraRisultato(press, mold, result);

  resultSection.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
});

// Avvio dell'applicazione.
caricaDati();

// Registrazione PWA.
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js")
      .catch(error => console.error("Service Worker:", error));
  });
}
