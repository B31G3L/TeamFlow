/**
 * Urlaubssperre-Dialog
 * Verwalten von Urlaubssperren für einzelne Mitarbeiter.
 * Liegt ein Urlaubsantrag in einer Sperre, wird das im Urlaub-Dialog
 * bei den Hinweisen angezeigt und vor dem Speichern nachgefragt.
 */

class UrlaubssperreDialog extends DialogBase {
  _esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  async zeigeUrlaubssperrenVerwalten(mitarbeiterId, callback) {
    const ma = await this.dataManager.getMitarbeiter(mitarbeiterId);
    if (!ma) {
      showNotification('Fehler', 'Mitarbeiter nicht gefunden', 'danger');
      return;
    }

    const heute = formatDatumLokal(new Date());
    let geaendert = false;

    const modalHtml = `
      <div class="modal fade" id="urlaubssperreModal" tabindex="-1">
        <div class="modal-dialog modal-lg">
          <div class="modal-content">
            <div class="modal-header bg-danger text-white">
              <h5 class="modal-title">
                <i class="bi bi-slash-circle"></i> Urlaubssperren – ${this._esc(ma.vorname)} ${this._esc(ma.nachname)}
              </h5>
              <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
            </div>
            <div class="modal-body">
              <form id="sperreForm" class="card bg-dark border-secondary mb-3">
                <div class="card-body">
                  <h6 class="mb-3"><i class="bi bi-plus-circle"></i> Neue Sperre</h6>
                  <div class="row g-2 align-items-end">
                    <div class="col-md-3">
                      <label class="form-label">Von *</label>
                      <input type="date" class="form-control" id="sperreVon" value="${heute}" required>
                    </div>
                    <div class="col-md-3">
                      <label class="form-label">Bis *</label>
                      <input type="date" class="form-control" id="sperreBis" value="${heute}" required>
                    </div>
                    <div class="col-md-4">
                      <label class="form-label">Grund</label>
                      <input type="text" class="form-control" id="sperreGrund" placeholder="z.B. Inventur, Projektphase">
                    </div>
                    <div class="col-md-2">
                      <button type="button" class="btn btn-danger w-100" id="btnSperreHinzufuegen">
                        <i class="bi bi-plus-lg"></i> Hinzufügen
                      </button>
                    </div>
                  </div>
                </div>
              </form>

              <h6><i class="bi bi-list-ul"></i> Eingetragene Sperren</h6>
              <div id="sperrenListe"></div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Schließen</button>
            </div>
          </div>
        </div>
      </div>
    `;

    const modal = await this.showModal(modalHtml, null);
    const modalElement = document.getElementById('urlaubssperreModal');
    if (!modalElement) return;

    const liste = modalElement.querySelector('#sperrenListe');
    const vonInput = modalElement.querySelector('#sperreVon');
    const bisInput = modalElement.querySelector('#sperreBis');
    const grundInput = modalElement.querySelector('#sperreGrund');

    const renderListe = async () => {
      const sperren = await this.dataManager.getUrlaubssperren(mitarbeiterId);
      if (sperren.length === 0) {
        liste.innerHTML = `<div class="text-muted fst-italic">Keine Urlaubssperren eingetragen.</div>`;
        return;
      }
      liste.innerHTML = `
        <table class="table table-dark table-sm table-hover align-middle mb-0">
          <thead><tr><th>Von</th><th>Bis</th><th>Grund</th><th></th><th style="width:1%"></th></tr></thead>
          <tbody>
            ${sperren.map(s => {
              const vorbei = s.bis_datum < heute;
              const aktiv = s.von_datum <= heute && s.bis_datum >= heute;
              return `
                <tr class="${vorbei ? 'text-muted' : ''}">
                  <td>${formatDatumAnzeige(s.von_datum)}</td>
                  <td>${formatDatumAnzeige(s.bis_datum)}</td>
                  <td>${this._esc(s.grund) || '<span class="text-muted">-</span>'}</td>
                  <td>${aktiv ? '<span class="badge bg-danger">aktiv</span>' : vorbei ? '<span class="badge bg-secondary">vorbei</span>' : '<span class="badge bg-warning text-dark">geplant</span>'}</td>
                  <td>
                    <button type="button" class="btn btn-sm btn-outline-danger btn-sperre-loeschen" data-id="${s.id}" title="Sperre löschen">
                      <i class="bi bi-trash"></i>
                    </button>
                  </td>
                </tr>`;
            }).join('')}
          </tbody>
        </table>`;
    };

    vonInput.addEventListener('change', () => {
      bisInput.min = vonInput.value;
      if (bisInput.value < vonInput.value) bisInput.value = vonInput.value;
    });
    bisInput.min = vonInput.value;

    modalElement.querySelector('#btnSperreHinzufuegen').addEventListener('click', async () => {
      try {
        await this.dataManager.urlaubssperreHinzufuegen(
          mitarbeiterId, vonInput.value, bisInput.value, grundInput.value.trim()
        );
        geaendert = true;
        grundInput.value = '';
        showNotification('Erfolg', 'Urlaubssperre eingetragen', 'success');
        await renderListe();
      } catch (error) {
        showNotification('Fehler', error.message, 'danger');
      }
    });

    liste.addEventListener('click', async (e) => {
      const btn = e.target.closest('.btn-sperre-loeschen');
      if (!btn) return;
      if (!confirm('Diese Urlaubssperre wirklich löschen?')) return;
      try {
        await this.dataManager.urlaubssperreLoeschen(parseInt(btn.dataset.id, 10));
        geaendert = true;
        showNotification('Erfolg', 'Urlaubssperre gelöscht', 'success');
        await renderListe();
      } catch (error) {
        showNotification('Fehler', error.message, 'danger');
      }
    });

    // Enter im Formular = Hinzufügen
    modalElement.querySelector('#sperreForm').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        modalElement.querySelector('#btnSperreHinzufuegen').click();
      }
    });

    modalElement.addEventListener('hidden.bs.modal', () => {
      if (callback) callback(geaendert);
    }, { once: true });

    await renderListe();
    return modal;
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = UrlaubssperreDialog;
}
