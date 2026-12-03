/* ==========================================================================
   IPTI SHARED OFFICIAL CERTIFICATE RENDERER
   Used across Verify (/verify), Learner (/learner), and Admin (/admin)
   ========================================================================== */

(function (global) {
  function escCertHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatCertDate(rawDate) {
    if (!rawDate) return new Date().toLocaleDateString('en-GB');
    const d = new Date(rawDate);
    if (isNaN(d.getTime())) return String(rawDate);
    return d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  }

  function buildFallbackRefId(cert) {
    if (cert && cert.referenceId && /^\d{10}$/.test(String(cert.referenceId).trim())) {
      return String(cert.referenceId).trim();
    }
    const seedStr = String((cert && (cert.studentId || cert.id || cert.studentName)) || 'IPTI2026');
    let h = 2166136261;
    for (let i = 0; i < seedStr.length; i++) {
      h ^= seedStr.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const num = (Math.abs(h) % 9000000000) + 1000000000;
    return String(num).slice(0, 10);
  }

  function buildDefaultDescription(programName) {
    const prog = programName || 'Professional Training Program';
    return `Has completed the required coursework and training in ${prog}. Conducted by the Institute of Professional Training & Innovation (IPTI). This Certificate confirms intensive practical training and project-based learning in ${prog}. This achievement demonstrates commitment and professionalism in the field of ${prog}.`;
  }

  function renderOfficialCertificateHTML(certData) {
    const cert = certData || {};
    const studentName = cert.studentName || cert.fullName || 'Student Name';
    const program = cert.program || 'Professional Training Program';
    const studentId = cert.studentId || 'IPTI-2026-STU-01';
    const referenceId = buildFallbackRefId(cert);
    const issueDateFormatted = formatCertDate(cert.issueDate || cert.createdAt);
    const descriptionText = (cert.description && String(cert.description).trim())
      || (cert.notes && String(cert.notes).trim())
      || buildDefaultDescription(program);

    return `
      <div class="official-cert-sheet" id="officialCertSheet">
        <div class="official-cert-ribbon top" aria-hidden="true"></div>

        <div class="official-cert-inner">
          <div class="official-cert-inner-frame" aria-hidden="true"></div>

          <!-- Center Faint Emblem Watermark -->
          <div class="official-cert-watermark" aria-hidden="true">
            <img src="/assets/ipti-logo-transparent.png" alt="">
          </div>

          <!-- Four Stepped Academic Corner Ornaments -->
          <svg class="official-cert-corner tl" viewBox="0 0 64 64" aria-hidden="true">
            <path d="M2 58 V2 H58" fill="none" stroke="#C5A059" stroke-width="2"/>
            <path d="M8 50 V8 H50" fill="none" stroke="#0F4332" stroke-width="1" stroke-opacity="0.5"/>
            <path d="M2 16 H16 V2" fill="none" stroke="#C5A059" stroke-width="1.3"/>
            <polygon points="10,2 14,6 10,10 6,6" fill="#C5A059" fill-opacity="0.75"/>
          </svg>
          <svg class="official-cert-corner tr" viewBox="0 0 64 64" aria-hidden="true">
            <path d="M2 58 V2 H58" fill="none" stroke="#C5A059" stroke-width="2"/>
            <path d="M8 50 V8 H50" fill="none" stroke="#0F4332" stroke-width="1" stroke-opacity="0.5"/>
            <path d="M2 16 H16 V2" fill="none" stroke="#C5A059" stroke-width="1.3"/>
            <polygon points="10,2 14,6 10,10 6,6" fill="#C5A059" fill-opacity="0.75"/>
          </svg>
          <svg class="official-cert-corner bl" viewBox="0 0 64 64" aria-hidden="true">
            <path d="M2 58 V2 H58" fill="none" stroke="#C5A059" stroke-width="2"/>
            <path d="M8 50 V8 H50" fill="none" stroke="#0F4332" stroke-width="1" stroke-opacity="0.5"/>
            <path d="M2 16 H16 V2" fill="none" stroke="#C5A059" stroke-width="1.3"/>
            <polygon points="10,2 14,6 10,10 6,6" fill="#C5A059" fill-opacity="0.75"/>
          </svg>
          <svg class="official-cert-corner br" viewBox="0 0 64 64" aria-hidden="true">
            <path d="M2 58 V2 H58" fill="none" stroke="#C5A059" stroke-width="2"/>
            <path d="M8 50 V8 H50" fill="none" stroke="#0F4332" stroke-width="1" stroke-opacity="0.5"/>
            <path d="M2 16 H16 V2" fill="none" stroke="#C5A059" stroke-width="1.3"/>
            <polygon points="10,2 14,6 10,10 6,6" fill="#C5A059" fill-opacity="0.75"/>
          </svg>

          <div class="official-cert-header">
            <div class="official-cert-logo-circle">
              <img src="/assets/ipti-logo-transparent.png" alt="IPTI Official Crest" class="official-cert-logo-img">
            </div>
            <p class="official-cert-inst-name">Institute of Professional Training &amp; Innovation</p>
          </div>

          <div class="official-cert-middle">
            <h1 class="official-cert-title">Certificate of Completion</h1>
            <h2 class="official-cert-program">${escCertHtml(program)}</h2>
            <p class="official-cert-lead">This is to Certify that</p>
            <div class="official-cert-student-name">${escCertHtml(studentName)}</div>
            <div class="official-cert-name-rule"></div>
            <p class="official-cert-desc">${escCertHtml(descriptionText)}</p>
          </div>

          <div class="official-cert-bottom">
            <div class="official-cert-meta-row">
              <div class="official-cert-meta-item meta-left">
                <span>Date of Issuance:</span>
                <strong>${escCertHtml(issueDateFormatted)}</strong>
              </div>
              <div class="official-cert-meta-item meta-center">
                <span>Reference ID:</span>
                <strong class="mono">${escCertHtml(referenceId)}</strong>
              </div>
              <div class="official-cert-meta-item meta-right">
                <span>Student ID:</span>
                <strong class="mono">${escCertHtml(studentId)}</strong>
              </div>
            </div>

            <div class="official-cert-footer">
              <div class="official-cert-footer-left">
                <div class="official-cert-qr-wrap">
                  <img src="/assets/qr-code%20(1).png" alt="Verify Certificate QR Code" class="official-cert-qr-img">
                  <span class="official-cert-qr-label">Scan to Verify</span>
                </div>
              </div>

              <div class="official-cert-footer-center">
                <img src="/assets/ipti-seal-transparent.png" alt="IPTI Official Seal" class="official-cert-seal-img">
              </div>

              <div class="official-cert-footer-right">
                <div class="official-cert-verified-badge">
                  <i class="fa-solid fa-circle-check"></i> Verified Authentic
                </div>
                <div class="official-cert-sign-role">IPTI Central Academic Registry</div>
                <div class="official-cert-sign-role" style="font-weight: 800; color: #0F4332; margin-top: 4px;">Program Administrator</div>
                <div class="official-cert-sign-role">Institute of Professional Training &amp; Innovation</div>
              </div>
            </div>
          </div>
        </div>

        <div class="official-cert-ribbon bottom" aria-hidden="true"></div>
      </div>
    `;
  }

  function loadExternalScript(src) {
    return new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${src}"]`);
      if (existing) {
        if (existing.dataset.loaded === '1') return resolve();
        existing.addEventListener('load', () => resolve(), { once: true });
        existing.addEventListener('error', () => reject(new Error('Failed to load ' + src)), { once: true });
        return;
      }
      const s = document.createElement('script');
      s.src = src;
      s.crossOrigin = 'anonymous';
      s.addEventListener('load', () => { s.dataset.loaded = '1'; resolve(); }, { once: true });
      s.addEventListener('error', () => reject(new Error('Failed to load ' + src)), { once: true });
      document.head.appendChild(s);
    });
  }

  async function downloadOfficialCertificatePDF(btnEl, studentId) {
    const sheet = document.getElementById('officialCertSheet');
    if (!sheet) {
      window.print();
      return;
    }

    const origHtml = btnEl ? btnEl.innerHTML : '';
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> <span>Generating PDF...</span>';
    }

    try {
      if (typeof window.html2canvas !== 'function') {
        await loadExternalScript('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
      }
      if (!window.jspdf || !window.jspdf.jsPDF) {
        await loadExternalScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
      }

      // Render an offscreen A4-locked clone so mobile/modal widths never squish the PDF
      const host = document.createElement('div');
      host.style.cssText = 'position:fixed;left:-99999px;top:0;width:1122px;height:794px;background:#ffffff;z-index:-1;';
      const clone = sheet.cloneNode(true);
      clone.classList.add('cert-pdf-exporting');
      host.appendChild(clone);
      document.body.appendChild(host);

      // Ensure all images in clone are loaded
      const imgs = Array.from(clone.querySelectorAll('img'));
      await Promise.all(imgs.map(img => img.complete ? Promise.resolve() : new Promise(res => {
        img.onload = res;
        img.onerror = res;
      })));

      const canvas = await window.html2canvas(clone, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#FDFBF7',
        width: 1122,
        height: 794
      });
      document.body.removeChild(host);

      const imgData = canvas.toDataURL('image/png');
      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
      const margin = 5;
      const targetW = 297 - margin * 2;
      const targetH = targetW * (canvas.height / canvas.width);
      const offsetY = Math.max(0, (210 - targetH) / 2);

      pdf.addImage(imgData, 'PNG', margin, offsetY, targetW, targetH);
      const safeId = String(studentId || 'IPTI').replace(/[^a-zA-Z0-9_-]/g, '_');
      pdf.save(`IPTI-Certificate-${safeId}.pdf`);
    } catch (err) {
      console.warn('Direct PDF generation fell back to browser print:', err);
      window.print();
    } finally {
      if (btnEl) {
        btnEl.disabled = false;
        btnEl.innerHTML = origHtml;
      }
    }
  }

  global.IPTI_CERT_MAX_WORDS = 65;
  global.buildDefaultCertDescription = buildDefaultDescription;
  global.renderOfficialCertificateHTML = renderOfficialCertificateHTML;
  global.downloadOfficialCertificatePDF = downloadOfficialCertificatePDF;
})(window);
