
export interface GoogleFile {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime: string;
}

export const fetchDriveFiles = async (token: string): Promise<GoogleFile[]> => {
  try {
    const q = encodeURIComponent("mimeType = 'application/vnd.google-apps.document' or mimeType = 'application/vnd.google-apps.spreadsheet' or mimeType = 'text/plain'");
    const res = await fetch(`https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=modifiedTime desc&fields=files(id, name, mimeType, modifiedTime)&pageSize=20`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) {
      throw new Error(`Failed to fetch files: ${res.statusText}`);
    }
    const data = await res.json();
    return data.files || [];
  } catch (error) {
    console.error("Error fetching Drive files:", error);
    throw error;
  }
};

export const fetchDocContent = async (fileId: string, token: string): Promise<string> => {
  try {
    const res = await fetch(`https://docs.googleapis.com/v1/documents/${fileId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) {
      throw new Error(`Failed to fetch doc: ${res.statusText}`);
    }
    const data = await res.json();
    
    // Extract text from Google Doc body
    let text = "";
    if (data.body && data.body.content) {
      data.body.content.forEach((item: any) => {
        if (item.paragraph && item.paragraph.elements) {
          item.paragraph.elements.forEach((element: any) => {
            if (element.textRun && element.textRun.content) {
              text += element.textRun.content;
            }
          });
        }
      });
    }
    return text.trim() || "Documento vacío.";
  } catch (error) {
    console.error("Error fetching Doc content:", error);
    throw error;
  }
};

export const fetchSheetContent = async (fileId: string, token: string): Promise<string> => {
  try {
    // Primero, obtener metadatos para saber el nombre de la hoja
    const metaRes = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${fileId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!metaRes.ok) {
      throw new Error(`Failed to fetch spreadsheet metadata: ${metaRes.statusText}`);
    }
    const metadata = await metaRes.json();
    const sheetName = metadata.sheets?.[0]?.properties?.title || "Sheet1";
    
    // Obtener los valores del primer rango
    const range = encodeURIComponent(`${sheetName}!A1:Z100`);
    const res = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${fileId}/values/${range}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) {
      throw new Error(`Failed to fetch sheet values: ${res.statusText}`);
    }
    const data = await res.json();
    const values: string[][] = data.values || [];
    
    if (values.length === 0) {
      return "La hoja de cálculo está vacía.";
    }
    
    // Formatear como tabla Markdown legible para Lucía
    const formatted = values.map((row) => {
      return "| " + row.map(cell => String(cell || "").replace(/\|/g, "\\|")).join(" | ") + " |";
    }).join("\n");
    
    return `Hoja: ${sheetName}\n\n${formatted}`;
  } catch (error) {
    console.error("Error fetching Sheet content:", error);
    throw error;
  }
};

export const fetchFileContent = async (fileId: string, mimeType: string, token: string): Promise<string> => {
  if (mimeType === 'application/vnd.google-apps.document') {
    return fetchDocContent(fileId, token);
  } else if (mimeType === 'application/vnd.google-apps.spreadsheet') {
    return fetchSheetContent(fileId, token);
  } else {
    // Fallback: descargar crudo si es texto plano
    try {
      const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) {
        throw new Error(`Failed to download plain text: ${res.statusText}`);
      }
      return await res.text();
    } catch (e) {
      console.error("Fallback file read failed", e);
      return "Error al leer contenido de archivo.";
    }
  }
};
