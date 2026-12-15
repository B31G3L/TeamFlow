/**
 * Urlaubsanspruch-Dialog
 * Manuelle Korrektur des Urlaubsanspruchs für ein Jahr
 * (z.B. anteiliger Anspruch bei Eintritt unterjährig nach unten/oben korrigieren).
 * Der manuelle Wert überschreibt die automatische anteilige Berechnung.
 */

class UrlaubsanspruchDialog extends DialogBase {
  async zeigeUrlaubsanspruchAnpassen(mitarbeiterId, callback) {
    const stat = await this.dataManager.getMitarbeiterStatistik(mitarbeiterId);
    if (!stat) {
      showNotification('Fehler', 'Mitarbeiter nicht gefunden', 'danger');
      return;
    }

    const ma = stat.mitarbeiter;
    const jahr = this.dataManager.aktuellesJahr;
    const manuell = stat.urlaubsanspruch_manuell;
    const berechnet = stat.urlaubsanspruch_berechnet;
    const aktuell = stat.urlaubsanspruch;
    const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    const modalHtml = `
      <div class="modal fade" id="urlaubsanspruchModal" tabindex="-1">
        <div class="modal-dialog">
          <div class="modal-content">
            <div class="modal-header bg-info text-white">
              <h5 class="modal-title">
                <i class="bi bi-pencil-square"></i> Urlaubsanspruch korrigieren
              </h5>
              <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
            </div>
            <div class="modal-body">
              <div class="mb-3">
                <p class="mb-1"><strong>Mitarbeiter:</strong> ${esc(ma.vorname)} ${esc(ma.nachname)}</p>
                <p class="mb-1"><strong>Jahr:</strong> ${jahr}</p>
                <p class="mb-1"><strong>Jahresurlaub laut Stammdaten:</strong> ${formatZahl(ma.urlaubstage_jahr)} Tage</p>
                <p class="mb-1"><strong>Automatisch berechnet:</strong> ${formatZahl(berechnet)} Tage</p>
                <p class="mb-0"><strong>Aktueller Anspruch:</strong> ${formatZahl(aktuell)} Tage
                  ${manuell
                    ? '<span class="badge bg-warning text-dark ms-2">Manuell korrigiert</span>'
                    : '<span class="badge bg-secondary ms-2">Automatisch berechnet</span>'}
                </p>
              </div>

              <form id="urlaubsanspruchForm">
                <div class="mb-3">
                  <label class="form-label">Neuer Urlaubsanspruch ${jahr} (Tage) *</label>
                  <input type="number" class="form-control" id="anspruchTage"
                         value="${aktuell}" step="0.01" min="0" max="365" required>
                  <small class="form-text text-muted">
                    Überschreibt die automatische Berechnung nur für ${jahr}. Wirkt sich auf Resturlaub und Übertrag aus.
                  </small>
                </div>

                <div class="mb-3">
                  <label class="form-label">Notiz (optional)</label>
                  <textarea class="form-control" id="anspruchNotiz" rows="2"
                            placeholder="z.B. Eintritt unterjährig, auf ganze Tage abgerundet">${manuell && manuell.notiz ? esc(manuell.notiz) : ''}</textarea>
                </div>

                ${manuell ? `
                  <div class="form-check mb-1">
                    <input class="form-check-input" type="checkbox" id="anspruchZuruecksetzen">
                    <label class="form-check-label" for="anspruchZuruecksetzen">
                      Korrektur entfernen (zurück zur automatischen Berechnung: ${formatZahl(berechnet)} Tage)
                    </label>
                  </div>
                ` : ''}
              </form>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Abbrechen</button>
              <button type="button" class="btn btn-info" id="btnSpeichern">
                <i class="bi bi-check-lg"></i> Speichern
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    await this.showModal(modalHtml, async () => {
      const zuruecksetzen = document.getElementById('anspruchZuruecksetzen');
      if (zuruecksetzen && zuruecksetzen.checked) {
        await this.dataManager.loescheManuellerUrlaubsanspruch(mitarbeiterId, jahr);
        showNotification('Erfolg', 'Urlaubsanspruch wird wieder automatisch berechnet', 'success');
        if (callback) await callback();
        return true;
      }

      const form = document.getElementById('urlaubsanspruchForm');
      if (!form.checkValidity()) {
        form.reportValidity();
        return false;
      }

      const tage = parseFloat(document.getElementById('anspruchTage').value);
      if (isNaN(tage) || tage < 0) {
        showNotification('Fehler', 'Ungültiger Wert für den Urlaubsanspruch', 'danger');
        return false;
      }
      const notiz = document.getElementById('anspruchNotiz').value.trim() || null;

      await this.dataManager.setManuellerUrlaubsanspruch(mitarbeiterId, jahr, tage, notiz);
      showNotification('Erfolg', `Urlaubsanspruch ${jahr} auf ${formatZahl(tage)} Tage gesetzt`, 'success');
      if (callback) await callback();
      return true;
    });
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = UrlaubsanspruchDialog;
}
