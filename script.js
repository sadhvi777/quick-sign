function setupDropZone(pageWrapper, viewport) {
  pageWrapper.addEventListener('dragover', e => e.preventDefault());

  pageWrapper.addEventListener('drop', e => {
    e.preventDefault();
    if (!signatureDataUrl) return;

    const rect = pageWrapper.getBoundingClientRect();
    const dropX = e.clientX - rect.left;
    const dropY = e.clientY - rect.top;

    // Create container wrapper
    const sigWrapper = document.createElement('div');
    sigWrapper.className = 'sig-wrapper';
    sigWrapper.style.width = '140px';
    sigWrapper.style.height = '50px';
    sigWrapper.style.left = `${dropX}px`;
    sigWrapper.style.top = `${dropY}px`;
    sigWrapper.dataset.pageNum = pageWrapper.dataset.pageNum;
    sigWrapper.dataset.displayWidth = viewport.width;
    sigWrapper.dataset.displayHeight = viewport.height;

    // Image element
    const img = document.createElement('img');
    img.src = signatureDataUrl;

    // Delete Button
    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'sig-delete-btn';
    deleteBtn.innerHTML = '×';
    deleteBtn.onclick = (e) => {
      e.stopPropagation();
      sigWrapper.remove(); // Removes from DOM
    };

    // Resize Handle
    const resizeHandle = document.createElement('div');
    resizeHandle.className = 'sig-resize-handle';
    makeResizable(sigWrapper, resizeHandle);

    // Make wrapper repositionable
    makeDraggable(sigWrapper, pageWrapper);

    sigWrapper.appendChild(img);
    sigWrapper.appendChild(deleteBtn);
    sigWrapper.appendChild(resizeHandle);
    pageWrapper.appendChild(sigWrapper);
  });
}

// Enable resizing via handle drag
function makeResizable(wrapper, handle) {
  handle.addEventListener('mousedown', e => {
    e.stopPropagation();
    e.preventDefault();

    const startX = e.clientX;
    const startY = e.clientY;
    const startWidth = wrapper.offsetWidth;
    const startHeight = wrapper.offsetHeight;

    function onMouseMove(e) {
      const newWidth = Math.max(40, startWidth + (e.clientX - startX));
      const newHeight = Math.max(20, startHeight + (e.clientY - startY));
      wrapper.style.width = `${newWidth}px`;
      wrapper.style.height = `${newHeight}px`;
    }

    function onMouseUp() {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    }

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  });
}

// Enable moving placed signatures on the canvas
function makeDraggable(wrapper, container) {
  let isDragging = false;
  let offsetX, offsetY;

  wrapper.addEventListener('mousedown', e => {
    if (e.target.classList.contains('sig-resize-handle')) return;
    isDragging = true;
    offsetX = e.clientX - wrapper.offsetLeft;
    offsetY = e.clientY - wrapper.offsetTop;
  });

  window.addEventListener('mousemove', e => {
    if (!isDragging) return;
    const containerRect = container.getBoundingClientRect();
    let left = e.clientX - offsetX;
    let top = e.clientY - offsetY;

    // Keep within bounds
    left = Math.max(0, Math.min(left, containerRect.width - wrapper.offsetWidth));
    top = Math.max(0, Math.min(top, containerRect.height - wrapper.offsetHeight));

    wrapper.style.left = `${left}px`;
    wrapper.style.top = `${top}px`;
  });

  window.addEventListener('mouseup', () => isDragging = false);
}

document.getElementById('downloadBtn').addEventListener('click', async () => {
  const activeSignatures = document.querySelectorAll('.sig-wrapper');
  if (!rawPdfBytes || activeSignatures.length === 0) {
    alert('Please upload a PDF and place at least one signature.');
    return;
  }

  const { PDFDocument } = PDFLib;
  const pdfDoc = await PDFDocument.load(rawPdfBytes);
  const embeddedImg = await pdfDoc.embedPng(signatureDataUrl);

  activeSignatures.forEach(wrapper => {
    const pageNum = parseInt(wrapper.dataset.pageNum);
    const displayWidth = parseFloat(wrapper.dataset.displayWidth);
    const displayHeight = parseFloat(wrapper.dataset.displayHeight);

    // Read current position and dimensions directly from DOM
    const dropX = wrapper.offsetLeft;
    const dropY = wrapper.offsetTop;
    const sigWidth = wrapper.offsetWidth;
    const sigHeight = wrapper.offsetHeight;

    const page = pdfDoc.getPages()[pageNum - 1];
    const { width: pdfWidth, height: pdfHeight } = page.getSize();

    // Scale from DOM preview coordinates to PDF points
    const scaleX = pdfWidth / displayWidth;
    const scaleY = pdfHeight / displayHeight;

    const targetWidth = sigWidth * scaleX;
    const targetHeight = sigHeight * scaleY;
    const pdfX = dropX * scaleX;
    const pdfY = pdfHeight - (dropY * scaleY) - targetHeight;

    page.drawImage(embeddedImg, {
      x: pdfX,
      y: pdfY,
      width: targetWidth,
      height: targetHeight
    });
  });

  const modifiedBytes = await pdfDoc.save();
  const blob = new Blob([modifiedBytes], { type: 'application/pdf' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'signed_document.pdf';
  link.click();
});