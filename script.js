// --- Elementos CSV ---
const csvInput = document.getElementById('csv-files');
const mergeCsvButton = document.getElementById('merge-csv-button');

// --- Elementos PDF ---
const pdfInput = document.getElementById('pdf-files');
const mergePdfButton = document.getElementById('merge-pdf-button');

// --- Elemento Geral ---
const statusDiv = document.getElementById('status');

// ==========================================
// LÓGICA CSV
// ==========================================
mergeCsvButton.addEventListener('click', () => {
    const files = csvInput.files;
    if (validarArquivos(files, 'csv')) {
        processarUI(mergeCsvButton, files.length, () => unirArquivosCSV(files));
    }
});

async function unirArquivosCSV(files) {
    let mergedData = [];
    let dataRowCount = 0; 
    let isFirstFile = true;
    let successfulFiles = 0;

    try {
        for (const file of files) {
            updateStatus(`Lendo CSV: ${file.name}...`, 'processing');
            const data = await parseCSV(file);
            
            if (data.length === 0) continue;

            if (isFirstFile) {
                mergedData.push(data[0]); 
                const fileData = data.slice(1);
                mergedData.push(...fileData); 
                dataRowCount += fileData.length;
                isFirstFile = false;
            } else {
                const fileData = data.slice(1);
                mergedData.push(...fileData);
                dataRowCount += fileData.length;
            }
            successfulFiles++;
        }

        if (mergedData.length <= 1) { 
            throw new Error("Nenhum dado útil encontrado nos CSVs.");
        }

        const csvFinal = Papa.unparse(mergedData, { encoding: "utf8" }); 
        downloadArquivo(csvFinal, 'arquivos_unidos.csv', 'text/csv;charset=utf-8;');
        
        updateStatus(`Sucesso! ${successfulFiles} CSVs unidos (${dataRowCount} linhas).`, 'success');
        
        // --- NOVO: Reseta a interface CSV ---
        resetarInterface(csvInput);

    } catch (error) {
        tratarErro(error);
    } finally {
        mergeCsvButton.disabled = false;
    }
}

function parseCSV(file) {
    return new Promise((resolve, reject) => {
        Papa.parse(file, {
            header: false,
            skipEmptyLines: true, 
            complete: (results) => resolve(results.data),
            error: (error) => reject(error)
        });
    });
}

// ==========================================
// LÓGICA PDF
// ==========================================
mergePdfButton.addEventListener('click', () => {
    const files = pdfInput.files;
    if (validarArquivos(files, 'pdf')) {
        processarUI(mergePdfButton, files.length, () => unirArquivosPDF(files));
    }
});

async function unirArquivosPDF(files) {
    try {
        const { PDFDocument } = PDFLib;
        const mergedPdf = await PDFDocument.create(); 
        let successfulFiles = 0;

        for (const file of files) {
            updateStatus(`Processando PDF: ${file.name}...`, 'processing');
            const arrayBuffer = await file.arrayBuffer();
            const pdf = await PDFDocument.load(arrayBuffer);
            const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
            copiedPages.forEach((page) => mergedPdf.addPage(page));
            successfulFiles++;
        }

        updateStatus('Gerando arquivo final...', 'processing');
        
        const pdfBytes = await mergedPdf.save();
        const blob = new Blob([pdfBytes], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        dispararDownload(url, 'arquivos_unidos.pdf'); 

        updateStatus(`Sucesso! ${successfulFiles} PDFs foram unidos.`, 'success');

        // --- NOVO: Reseta a interface PDF ---
        resetarInterface(pdfInput);

    } catch (error) {
        tratarErro(error);
    } finally {
        mergePdfButton.disabled = false;
    }
}

// ==========================================
// UTILITÁRIOS E UI
// ==========================================

// --- NOVA FUNÇÃO DE RESET ---
function resetarInterface(inputElement) {
    // 1. Limpa a seleção de arquivos imediatamente
    inputElement.value = ""; 

    // 2. Aguarda 4 segundos para o usuário ler a mensagem de "Sucesso" e então limpa o status
    setTimeout(() => {
        // Só limpa se o status ainda for de "sucesso" (para não apagar uma nova mensagem de erro se o usuário for muito rápido)
        if (statusDiv.className.includes('success')) {
            statusDiv.textContent = "";
            statusDiv.className = "";
        }
    }, 4000);
}

function validarArquivos(files, typeName) {
    if (files.length === 0) {
        updateStatus(`Selecione pelo menos um arquivo ${typeName.toUpperCase()}.`, 'orange');
        return false;
    }
    return true;
}

function processarUI(button, count, actionFunction) {
    button.disabled = true;
    updateStatus(`Iniciando processamento de ${count} arquivo(s)...`, 'processing');
    setTimeout(actionFunction, 50); 
}

function updateStatus(message, type) {
    statusDiv.textContent = message;
    statusDiv.className = `status-${type}`;
}

function tratarErro(error) {
    console.error(error);
    updateStatus(`Erro: ${error.message || error}`, 'error');
}

function downloadArquivo(content, fileName, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    dispararDownload(url, fileName);
}

function dispararDownload(url, fileName) {
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}