/** Estrae il testo di un PDF, pagina per pagina, con le coordinate di ogni elemento. */
export async function readPdfPages(file) {
  const [pdfjs, { default: workerUrl }] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
  ])
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), verbosity: 0 })
  try {
    const doc = await task.promise
    const pages = []
    for (let n = 1; n <= doc.numPages; n++) {
      const { items } = await (await doc.getPage(n)).getTextContent()
      pages.push(items
        .filter(i => i.str?.trim())
        .map(i => ({ x: i.transform[4], y: i.transform[5], str: i.str })))
    }
    return pages
  } finally {
    await task.destroy()
  }
}
