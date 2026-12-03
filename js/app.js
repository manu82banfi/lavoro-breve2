
const PRESS_URL = "./data/presse.json";
const MOLD_URL = "./data/stampi.json";

let presses = [];
let molds = [];

const pressSelect = document.getElementById("press-select");
const moldInput = document.getElementById("mold-number");
const form = document.getElementById("check-form");
const resultSection = document.getElementById("result-section");
const resultContent = document.getElementById("result-content");
const dataStatus = document.getElementById("data-status");
const checkButton = document.getElementById("check-button");

// Protegge il testo inserito nei dati prima di mostrarlo nell'HTML.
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

    pressSelect.innerHTML = `
      <option value="">Seleziona una pressa</option>
    `;

    presses.forEach((press, index) => {
      const option = document.createElement("option");
      option.value = String(index);
      option.textContent = `Pressa ${press.numero}`;
      pressSelect.appendChild(option);
    });

    dataStatus.textContent =
      `Dati caricati: ${presses.length} presse e ${molds.length} stampi.`;

    checkButton.disabled = false;

  } catch (error) {
    console.error(error);
    dataStatus.textContent =
      "Errore nel caricamento dei dati. Controlla i file JSON.";
  }
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js")
      .catch(error => console.error("Service Worker:", error));
  });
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

  // ROBOT: requisito obbligatorio
  if (mold.robot === true && press.robot !== true) {
    incompatibilita.push("Lo stampo richiede il robot, ma la pressa non ne è provvista.");
    controlli.push(aggiungiControllo("Robot: non disponibile sulla pressa", "fail"));
  } else {
    controlli.push(aggiungiControllo("Robot: compatibile", "ok"));
  }

  // CESOIA: requisito obbligatorio
  if (mold.cesoia === true && press.cesoia !== true) {
    incompatibilita.push("Lo stampo richiede la cesoia, ma la pressa non ne è provvista.");
    controlli.push(aggiungiControllo("Cesoia: non disponibile sulla pressa", "fail"));
  } else {
    controlli.push(aggiungiControllo("Cesoia: compatibile", "ok"));
  }

  // PRESA IN FISSA: requisito obbligatorio
  if (mold.presa_fissa === true && press.presa_fissa !== true) {
    incompatibilita.push("Lo stampo richiede la presa in fissa, ma la pressa non la permette.");
    controlli.push(aggiungiControllo("Presa in fissa: non disponibile", "fail"));
  } else {
    controlli.push(aggiungiControllo("Presa in fissa: compatibile", "ok"));
  }

  // OLIO: non determina incompatibilità, ma genera un avviso.
  if (mold.olio === true && press.olio !== true) {
    avvisi.push(
      "Lo stampo richiede l'olio, ma la pressa non ne è provvista. Verificare se è possibile montare lo stampo su una pressa con martinetti integrati."
    );
    controlli.push(aggiungiControllo("Olio: da verificare", "warning"));
  } else {
    controlli.push(aggiungiControllo("Olio: disponibile o non necessario", "ok"));
  }

  // MARTINETTI: se la pressa ne ha meno di quelli richiesti, avviso.
  const martinettiRichiesti = Number(mold.martinetti) || 0;
  const martinettiDisponibili = Number(press.martinetti) || 0;

  if (martinettiRichiesti > martinettiDisponibili) {
    avvisi.push(
      `Lo stampo richiede ${martinettiRichiesti} martinetti, mentre la pressa ne dispone di ${martinettiDisponibili}. Verificare se è possibile il montaggio.`
    );
    controlli.push(aggiungiControllo("Martinetti: quantità da verificare", "warning"));
  } else {
    controlli.push(aggiungiControllo("Martinetti: quantità sufficiente", "ok"));
  }

  // STAMPI GEMELLI: solo richiesta di controllo.
  const gemelli = Array.isArray(mold.stampi_gemelli)
    ? mold.stampi_gemelli
    : [];

  if (gemelli.length > 0) {
    avvisi.push(
      `Lo stampo ha stampi gemelli (${gemelli.join(", ")}). Verificare se sono già presenti su altre presse.`
    );
    controlli.push(aggiungiControllo("Stampi gemelli: controllo necessario", "warning"));
  } else {
    controlli.push(aggiungiControllo("Stampi gemelli: nessuno indicato", "ok"));
  }

  // RISULTATO GENERALE
  const compatibile = incompatibilita.length === 0;

  return {
    compatibile,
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

  let html = `
    <div class="result-status ${statusClass}">
      ${statusText}
    </div>

    <div class="result-block">
      <h3>Controlli di compatibilità</h3>
      <ul class="check-list">
        ${result.controlli.join("")}
      </ul>
    </div>
  `;

  if (result.incompatibilita.length > 0) {
    html += `
      <div class="result-block">
        <h3>Incompatibilità riscontrate</h3>
        ${result.incompatibilita.map(message => `
          <div class="message error">${escapeHTML(message)}</div>
        `).join("")}
      </div>
    `;
  }

  if (result.avvisi.length > 0) {
    html += `
      <div class="result-block">
        <h3>Richieste di verifica</h3>
        ${result.avvisi.map(message => `
          <div class="message warning">${escapeHTML(message)}</div>
        `).join("")}
      </div>
    `;
  }

  html += `
    <div class="result-block">
      <h3>Informazioni stampo</h3>
      <div class="info-grid">
        ${aggiungiInformazione("Numero stampo", mold.numero)}
        ${aggiungiInformazione("Versioni macchina", siNo(mold.versioni_macchina))}
        ${aggiungiInformazione("Versioni officina", siNo(mold.versioni_officina))}
        ${aggiungiInformazione("Olio richiesto", siNo(mold.olio))}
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

    <div class="result-block">
      <h3>Informazioni pressa ${escapeHTML(press.numero)}</h3>
      <div class="info-grid">
        ${aggiungiInformazione("Tonnellaggio", `${press.tonnellaggio ?? "Non indicato"} t`)}
        ${aggiungiInformazione("Robot", siNo(press.robot))}
        ${aggiungiInformazione("Olio", siNo(press.olio))}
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

form.addEventListener("submit", event => {
  event.preventDefault();

  const pressIndex = pressSelect.value;
  const moldNumber = moldInput.value.trim().toUpperCase();

  if (pressIndex === "") {
    mostraErrore("Seleziona una pressa.");
    return;
  }

  if (!moldNumber) {
    mostraErrore("Inserisci il numero dello stampo.");
    return;
  }

  const press = presses[Number(pressIndex)];

  const mold = molds.find(item =>
    String(item.numero).trim().toUpperCase() === moldNumber
  );

  if (!mold) {
    mostraErrore(`Lo stampo ${moldNumber} non è presente nel file stampi.json.`);
    return;
  }

  const result = eseguiVerifica(press, mold);

  mostraRisultato(press, mold, result);

  resultSection.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
});

// Avvio
caricaDati();
