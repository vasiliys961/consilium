import {assertWorkspaceCurrent} from './workspace-clean.ts';
import {plannedLibraryQuery,type LibrarySearchPlan} from './library-search-intent.ts';
import {expandLibraryKeywords,librarySemanticScore,libraryTopicMatches,libraryQueryWords,normalizeLibraryText,isLibraryNavigationText,confidentLibrarySemanticScores} from './library-query.ts';
/**
 * Локальная база данных для персональной библиотеки (IndexedDB)
 */

import { embedQuery, dequantizedDot, isEmbeddingSupported } from './embeddings.ts';

type StoredVector = Float32Array | Int8Array;

export interface LibraryDocument {
  id: string;
  name: string;
  size: number;
  uploaded_at: string;
  chunksCount: number;
  pageCount?: number;
  textPages?: number;
  storage?: 'folder' | 'browser';
  /** SHA-256 of the complete file bytes. Not a clinical edition identifier. */
  fileSha256?: string;
  /** Last-modified timestamp of a connected local file at import (metadata check). */
  sourceModifiedAt?: number;
  /** Все текстовые фрагменты документа векторизованы (готовы к семантическому поиску). */
  vectorized?: boolean;
  /** Страницы документа проиндексированы как изображения (визуальный поиск, атлас). */
  imagesIndexed?: boolean;
  /** Количество проиндексированных изображений (страниц). */
  imagesCount?: number;
  visualIndexVersion?: string;
  visualPagesProcessed?: number;
  ocrMissingPages?: number[];
}

export interface LibraryImageChunk {
  id: string;
  documentId: string;
  pageId: number;
  /**
   * Миниатюра страницы (JPEG dataURL). У новых записей хранится отдельно
   * (imageThumbs) ради экономии RAM при поиске; поле остаётся опциональным
   * для обратной совместимости со старыми данными.
   */
  thumbnail?: string;
  /** Нормализованный CLIP-эмбеддинг изображения (Int8 — квантованный, Float32 — старые данные). */
  embedding: StoredVector;
}

export interface ImageSearchHit {
  documentId: string;
  documentName?: string;
  pageId: number;
  thumbnail: string;
  score: number;
}

export interface LibraryChunk {
  id: string;
  documentId: string;
  content: string;
  pageId?: number;
  sourceType?: 'text' | 'caption';
  tags?: string[];
  /** Нормализованный текстовый эмбеддинг (Int8 — квантованный, Float32 — старые данные). */
  embedding?: StoredVector;
}

export interface LibrarySearchHit {
  content: string;
  image?: string;
  thumbnail?: string;
  chunkId?: string;
  mode?: 'hybrid' | 'keyword' | 'page';
  documentId?: string;
  documentName?: string;
  pageId?: number;
  tags?: string[];
  score?: number;
  topicMatch?:'lexical'|'semantic';
}

const DB_NAME = 'MedicalLibraryDB';
const DB_VERSION = 5;
const DOCS_STORE = 'documents';
const CHUNKS_STORE = 'chunks';
const IMAGES_STORE = 'imageChunks';
const IMAGE_THUMBS_STORE = 'imageThumbs';
const FILES_STORE = 'documentFiles';

export interface LibraryChunkInput {
  content: string;
  pageId?: number;
  sourceType?: 'text' | 'caption';
  tags?: string[];
  embedding?: StoredVector;
  /** Import-only provenance: this chunk comes from OCR of a given PDF page. */
  ocrPage?: number;
}

function ensureDbSchema(request: IDBOpenDBRequest): void {
  const db = request.result;

  if (!db.objectStoreNames.contains(DOCS_STORE)) {
    db.createObjectStore(DOCS_STORE, { keyPath: 'id' });
  }

  if (!db.objectStoreNames.contains(CHUNKS_STORE)) {
    const chunksStore = db.createObjectStore(CHUNKS_STORE, { keyPath: 'id' });
    chunksStore.createIndex('documentId', 'documentId', { unique: false });
    chunksStore.createIndex('content', 'content', { unique: false });
    chunksStore.createIndex('pageId', 'pageId', { unique: false });
  } else {
    const transaction = request.transaction;
    if (transaction) {
      const chunksStore = transaction.objectStore(CHUNKS_STORE);
      if (!chunksStore.indexNames.contains('documentId')) {
        chunksStore.createIndex('documentId', 'documentId', { unique: false });
      }
      if (!chunksStore.indexNames.contains('content')) {
        chunksStore.createIndex('content', 'content', { unique: false });
      }
      if (!chunksStore.indexNames.contains('pageId')) {
        chunksStore.createIndex('pageId', 'pageId', { unique: false });
      }
    }
  }

  if (!db.objectStoreNames.contains(IMAGES_STORE)) {
    const imagesStore = db.createObjectStore(IMAGES_STORE, { keyPath: 'id' });
    imagesStore.createIndex('documentId', 'documentId', { unique: false });
  }

  if (!db.objectStoreNames.contains(IMAGE_THUMBS_STORE)) {
    const thumbsStore = db.createObjectStore(IMAGE_THUMBS_STORE, { keyPath: 'id' });
    thumbsStore.createIndex('documentId', 'documentId', { unique: false });
  }

  if (!db.objectStoreNames.contains(FILES_STORE)) {
    db.createObjectStore(FILES_STORE, { keyPath: 'documentId' });
  }
}

function openDb(version?: number): Promise<IDBDatabase> {assertWorkspaceCurrent();
  return new Promise((resolve, reject) => {
    const request = typeof version === 'number'
      ? indexedDB.open(DB_NAME, version)
      : indexedDB.open(DB_NAME);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = () => ensureDbSchema(request);
  });
}

export async function openLibraryDB(): Promise<IDBDatabase> {
  // Открываем БД без версии, чтобы не получить VersionError, если в браузере
  // уже есть более новая версия (например, после main-ветки/старой сборки).
  const db = await openDb();
  if (db.version < DB_VERSION) {
    db.close();
    return openDb(DB_VERSION);
  }
  return db;
}

function normalizeChunkInput(input: string | LibraryChunkInput): LibraryChunkInput {
  if (typeof input === 'string') {
    return {
      content: input,
      sourceType: 'text',
    };
  }
  return {
    content: input.content,
    pageId: input.pageId,
    sourceType: input.sourceType || 'text',
    tags: Array.isArray(input.tags) ? input.tags : undefined,
    embedding: input.embedding,
    ocrPage: Number.isInteger(input.ocrPage) && (input.ocrPage ?? 0)>0 ? input.ocrPage : undefined,
  };
}

export interface LibraryFileHandle {getFile():Promise<File>;requestPermission?:(options:{mode:'read'})=>Promise<string>}

export async function saveDocument(
  doc: LibraryDocument,
  chunks: Array<string | LibraryChunkInput>,
  sourceFile?: Blob,
  sourceHandle?: LibraryFileHandle
): Promise<void> {
  const db = await openLibraryDB();
  assertWorkspaceCurrent();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([DOCS_STORE, CHUNKS_STORE, FILES_STORE], 'readwrite');
    
    const docsStore = transaction.objectStore(DOCS_STORE);
    const chunksStore = transaction.objectStore(CHUNKS_STORE);
    const filesStore = transaction.objectStore(FILES_STORE);
    
    docsStore.put(doc);
    
    chunks.forEach((chunkInput, index) => {
      const normalized = normalizeChunkInput(chunkInput);
      chunksStore.put({
        id: normalized.ocrPage ? `${doc.id}_ocr_${normalized.ocrPage}_${index}` : `${doc.id}_${index}`,
        documentId: doc.id,
        content: normalized.content,
        pageId: normalized.pageId,
        sourceType: normalized.sourceType,
        tags: normalized.tags,
        embedding: normalized.embedding,
      });
    });

    if (sourceHandle) filesStore.put({documentId:doc.id,handle:sourceHandle});
    if (sourceFile) {
      filesStore.put({
        documentId: doc.id,
        blob: sourceFile,
        mimeType: sourceFile.type || 'application/octet-stream',
      });
    }
    
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error ?? Error('Не удалось сохранить книгу: транзакция отменена.'));
  });
}

export async function getAllDocuments(): Promise<LibraryDocument[]> {
  const db = await openLibraryDB();
  assertWorkspaceCurrent();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(DOCS_STORE, 'readonly');
    const store = transaction.objectStore(DOCS_STORE);
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function deleteDocument(id: string): Promise<void> {
  const db = await openLibraryDB();
  assertWorkspaceCurrent();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(
      [DOCS_STORE, CHUNKS_STORE, IMAGES_STORE, IMAGE_THUMBS_STORE, FILES_STORE],
      'readwrite'
    );

    transaction.objectStore(DOCS_STORE).delete(id);

    const deleteByDocId = (storeName: string) => {
      const store = transaction.objectStore(storeName);
      const request = store.index('documentId').getAllKeys(id);
      request.onsuccess = () => {
        (request.result || []).forEach((key) => store.delete(key));
      };
    };

    deleteByDocId(CHUNKS_STORE);
    deleteByDocId(IMAGES_STORE);
    deleteByDocId(IMAGE_THUMBS_STORE);
    transaction.objectStore(FILES_STORE).delete(id);

    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
}

/** Quick local check for a connected folder file. Size/date are indicators, not a cryptographic recheck. */
export type LibraryFolderSourceState='current'|'modified'|'unavailable'|'unverified';
export function libraryFolderFileState(doc:LibraryDocument,file:Blob|null):LibraryFolderSourceState{
  if(doc.storage!=='folder')return 'current';
  if(!file)return 'unavailable';
  if(doc.sourceModifiedAt===undefined)return 'unverified';
  const modified='lastModified' in file && typeof file.lastModified==='number' ? file.lastModified : null;
  return file.size!==doc.size || modified===null || modified!==doc.sourceModifiedAt ? 'modified' : 'current';
}
export async function checkLibraryFolderSource(doc:LibraryDocument):Promise<LibraryFolderSourceState>{
  if(doc.storage!=='folder')return 'current';
  try{return libraryFolderFileState(doc,await getDocumentSourceFile(doc.id));}
  catch{return 'unavailable';}
}

/**
 * Возвращает исходный PDF (Blob) документа, если он сохранён локально.
 */
export async function getDocumentSourceFile(documentId: string): Promise<Blob | null> {
  const db = await openLibraryDB();
  assertWorkspaceCurrent();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(FILES_STORE, 'readonly');
    const store = transaction.objectStore(FILES_STORE);
    const request = store.get(documentId);
    request.onsuccess = () => {
      const row = request.result as { blob?: Blob; handle?:LibraryFileHandle } | undefined;
      if(row?.handle){resolve(row.handle.getFile());}else resolve(row?.blob || null);
    };
    request.onerror = () => reject(request.error);
  });
}

/**
 * Возвращает чанки конкретного документа (например, загруженного шаблона протокола)
 */
export async function getDocumentChunks(documentId: string, limit: number = 5): Promise<string[]> {
  const db = await openLibraryDB();
  assertWorkspaceCurrent();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(CHUNKS_STORE, 'readonly');
    const store = transaction.objectStore(CHUNKS_STORE);
    const index = store.index('documentId');
    const request = index.getAll(documentId);

    request.onsuccess = () => {
      const rows = request.result as LibraryChunk[];
      const chunks = rows
        .map(row => row.content)
        .filter(Boolean)
        .slice(0, Math.max(1, limit));
      resolve(chunks);
    };

    request.onerror = () => reject(request.error);
  });
}

/**
 * Возвращает чанки конкретной страницы документа (для визуального RAG по image match).
 */
export async function getDocumentChunksByPage(
  documentId: string,
  pageId: number,
  limit: number = 2
): Promise<string[]> {
  const db = await openLibraryDB();
  assertWorkspaceCurrent();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(CHUNKS_STORE, 'readonly');
    const store = transaction.objectStore(CHUNKS_STORE);
    const index = store.index('documentId');
    const request = index.getAll(documentId);

    request.onsuccess = () => {
      const rows = (request.result as LibraryChunk[]) || [];
      const chunks = rows
        .filter((row) => Number.isFinite(Number(row.pageId)) && Number(row.pageId) === pageId)
        .map((row) => row.content)
        .filter(Boolean)
        .slice(0, Math.max(1, limit));
      resolve(chunks);
    };

    request.onerror = () => reject(request.error);
  });
}

/**
 * Возвращает полные записи чанков документа (включая эмбеддинги) — для реиндексации.
 */
export async function getDocumentChunkRecords(documentId: string): Promise<LibraryChunk[]> {
  const db = await openLibraryDB();
  assertWorkspaceCurrent();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(CHUNKS_STORE, 'readonly');
    const store = transaction.objectStore(CHUNKS_STORE);
    const index = store.index('documentId');
    const request = index.getAll(documentId);
    request.onsuccess = () => resolve((request.result as LibraryChunk[]) || []);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Сохраняет рассчитанные эмбеддинги для уже существующих чанков
 * и помечает документ как векторизованный.
 */
export async function saveChunkEmbeddings(
  documentId: string,
  embeddingsById: Map<string, StoredVector>,
  complete = true
): Promise<void> {
  const db = await openLibraryDB();
  assertWorkspaceCurrent();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([CHUNKS_STORE, DOCS_STORE], 'readwrite');
    const chunksStore = transaction.objectStore(CHUNKS_STORE);
    const docsStore = transaction.objectStore(DOCS_STORE);

    embeddingsById.forEach((embedding, chunkId) => {
      const getReq = chunksStore.get(chunkId);
      getReq.onsuccess = () => {
        const chunk = getReq.result as LibraryChunk | undefined;
        if (chunk) {
          chunk.embedding = embedding;
          chunksStore.put(chunk);
        }
      };
    });

    const docReq = docsStore.get(documentId);
    docReq.onsuccess = () => {
      const doc = docReq.result as LibraryDocument | undefined;
      if (doc) {
        doc.vectorized = complete;
        docsStore.put(doc);
      }
    };

    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
}

/**
 * Улучшенный поиск по чанкам: гибрид семантики (эмбеддинги) и ключевых слов (BM25).
 */
/**
 * Сохраняет проиндексированные изображения (миниатюра + вектор) документа
 * и помечает документ как имеющий визуальный индекс.
 */
export async function saveImageChunks(
  documentId: string,
  items: Array<{ pageId: number; thumbnail: string; embedding: StoredVector }>
): Promise<void> {
  const db = await openLibraryDB();
  assertWorkspaceCurrent();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(
      [IMAGES_STORE, IMAGE_THUMBS_STORE, DOCS_STORE],
      'readwrite'
    );
    const imagesStore = transaction.objectStore(IMAGES_STORE);
    const thumbsStore = transaction.objectStore(IMAGE_THUMBS_STORE);
    const docsStore = transaction.objectStore(DOCS_STORE);

    items.forEach((item) => {
      // id по номеру страницы — устойчив к дозагрузке диапазонами и повторной
      // индексации: та же страница перезапишется, дубликаты не появятся.
      const id = `${documentId}_p_${item.pageId}`;
      // Лёгкая запись (только вектор и метаданные) — её грузит поиск.
      imagesStore.put({
        id,
        documentId,
        pageId: item.pageId,
        embedding: item.embedding,
      } satisfies LibraryImageChunk);
      // Тяжёлая миниатюра — отдельно, подтягивается только для топ-результатов.
      thumbsStore.put({ id, documentId, thumbnail: item.thumbnail });
    });

    // Пересчитываем фактическое число проиндексированных страниц документа —
    // корректно при дозагрузке партиями и по диапазонам (без двойного счёта).
    let count = 0;
    const cursorReq = imagesStore.openCursor();
    cursorReq.onsuccess = () => {
      const cursor = cursorReq.result;
      if (cursor) {
        if ((cursor.value as LibraryImageChunk).documentId === documentId) count += 1;
        cursor.continue();
        return;
      }
      const docReq = docsStore.get(documentId);
      docReq.onsuccess = () => {
        const doc = docReq.result as LibraryDocument | undefined;
        if (doc) {
          doc.imagesIndexed = true;
          doc.imagesCount = count;
          docsStore.put(doc);
        }
      };
    };

    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
}

/**
 * Подтягивает миниатюры по списку id (для топ-результатов визуального поиска).
 */
function fetchThumbnails(ids: string[]): Promise<Map<string, string>> {
  return openLibraryDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const result = new Map<string, string>();
        if (ids.length === 0) {
          resolve(result);
          return;
        }
        const transaction = db.transaction(IMAGE_THUMBS_STORE, 'readonly');
        const store = transaction.objectStore(IMAGE_THUMBS_STORE);
        ids.forEach((id) => {
          const req = store.get(id);
          req.onsuccess = () => {
            const row = req.result as { thumbnail?: string } | undefined;
            if (row?.thumbnail) result.set(id, row.thumbnail);
          };
        });
        transaction.oncomplete = () => resolve(result);
        transaction.onerror = () => reject(transaction.error);
      })
  );
}

/**
 * Визуальный поиск: находит наиболее похожие изображения атласов по готовому
 * вектору запроса (CLIP image или text эмбеддинг).
 */
export async function searchImagesByVector(
  queryVector: Float32Array,
  limit: number = 6
): Promise<ImageSearchHit[]> {
  const db = await openLibraryDB();
  assertWorkspaceCurrent();

  // Шаг 1: грузим только лёгкие записи (векторы + метаданные) и ранжируем.
  const ranked = await new Promise<
    Array<{ id: string; documentId: string; documentName?: string; pageId: number; score: number; inlineThumb?: string }>
  >((resolve, reject) => {
    const transaction = db.transaction([IMAGES_STORE, DOCS_STORE], 'readonly');
    const imagesRequest = transaction.objectStore(IMAGES_STORE).getAll();
    const docsRequest = transaction.objectStore(DOCS_STORE).getAll();

    let images: LibraryImageChunk[] | null = null;
    let docs: LibraryDocument[] | null = null;

    const finish = () => {
      if (!images || !docs) return;
      const docsById = new Map(docs.map((doc) => [doc.id, doc] as const));
      const top = images
        .filter((img) => img.embedding && img.embedding.length > 0)
        .map((img) => ({
          id: img.id,
          documentId: img.documentId,
          documentName: docsById.get(img.documentId)?.name,
          pageId: img.pageId,
          score: dequantizedDot(queryVector, img.embedding),
          // Старые записи могли хранить миниатюру inline — используем как fallback.
          inlineThumb: img.thumbnail,
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, limit);
      resolve(top);
    };

    imagesRequest.onsuccess = () => {
      images = (imagesRequest.result as LibraryImageChunk[]) || [];
      finish();
    };
    docsRequest.onsuccess = () => {
      docs = (docsRequest.result as LibraryDocument[]) || [];
      finish();
    };
    imagesRequest.onerror = () => reject(imagesRequest.error);
    docsRequest.onerror = () => reject(docsRequest.error);
  });

  // Шаг 2: подтягиваем миниатюры только для топ-результатов.
  const idsNeedingThumb = ranked.filter((r) => !r.inlineThumb).map((r) => r.id);
  const thumbs = await fetchThumbnails(idsNeedingThumb);

  return ranked.map((r) => ({
    documentId: r.documentId,
    documentName: r.documentName,
    pageId: r.pageId,
    thumbnail: r.inlineThumb || thumbs.get(r.id) || '',
    score: r.score,
  }));
}

/**
 * Загружает все чанки и документы из IndexedDB за одну транзакцию.
 */
function loadAllChunksAndDocs(): Promise<{ chunks: LibraryChunk[]; docs: LibraryDocument[] }> {
  return openLibraryDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const transaction = db.transaction([CHUNKS_STORE, DOCS_STORE], 'readonly');
        const chunksRequest = transaction.objectStore(CHUNKS_STORE).getAll();
        const docsRequest = transaction.objectStore(DOCS_STORE).getAll();

        let chunks: LibraryChunk[] | null = null;
        let docs: LibraryDocument[] | null = null;
        const finish = () => {
          if (chunks && docs) resolve({ chunks, docs });
        };

        chunksRequest.onsuccess = () => {
          chunks = (chunksRequest.result as LibraryChunk[]) || [];
          finish();
        };
        docsRequest.onsuccess = () => {
          docs = (docsRequest.result as LibraryDocument[]) || [];
          finish();
        };
        chunksRequest.onerror = () => reject(chunksRequest.error);
        docsRequest.onerror = () => reject(docsRequest.error);
      })
  );
}

const KEYWORD_WEIGHT = 0.7;
const SEMANTIC_WEIGHT = 0.3;
const MIN_RELEVANCE_SCORE = 0.22;

/**
 * Считает BM25-подобную оценку чанка по ключевым словам запроса.
 */
function computeKeywordScore(
  chunk: LibraryChunk,
  queryLower: string,
  expandedKeywords: string[],
  avgChunkLength: number
): number {
  const contentLower = normalizeLibraryText(chunk.content);
  let score = 0;
  expandedKeywords.forEach((word) => {
    if (!word || word.length < 2) return;

    let from = 0;
    let tf = 0;
    while (from < contentLower.length) {
      const idx = contentLower.indexOf(word, from);
      if (idx === -1) break;
      tf += 1;
      from = idx + Math.max(1, word.length);
    }
    if (tf <= 0) return;

    const k1 = 1.2;
    const b = 0.75;
    const dl = Math.max(1, chunk.content.length);
    const normalizedTf = ((k1 + 1) * tf) / (k1 * (1 - b + b * (dl / Math.max(1, avgChunkLength))) + tf);
    score += normalizedTf;

    if (contentLower.includes(' ' + word) || contentLower.startsWith(word)) {
      score += 0.2;
    }
  });

  if (queryLower.length >= 8 && contentLower.includes(queryLower.slice(0, Math.min(24, queryLower.length)))) {
    score += 0.8;
  }
  if (chunk.sourceType === 'caption') {
    score *= 0.9;
  }
  if (Array.isArray(chunk.tags) && chunk.tags.length > 0) {
    const tagsLower = chunk.tags.map(normalizeLibraryText);
    if (expandedKeywords.some((word) => tagsLower.some((tag) => tag.includes(word)))) {
      score += 0.6;
    }
  }
  return score;
}

/**
 * Улучшенный поиск по чанкам: гибрид семантики (эмбеддинги) и ключевых слов (BM25).
 * Если в библиотеке нет векторизованных документов или модель недоступна,
 * прозрачно работает только по ключевым словам (как раньше).
 */
export async function searchLibraryLocalWithMeta(query: string, limit: number = 3, documentId?: string, allowSubstringFallback = true, topicQuery=query, searchPlan?:LibrarySearchPlan,semanticQuery?:(query:string)=>Promise<Float32Array>): Promise<LibrarySearchHit[]> {
  const loaded = await loadAllChunksAndDocs();
  const allChunks = loaded.chunks.filter(chunk=>!documentId||chunk.documentId===documentId);
  const allDocs = loaded.docs.filter(doc=>!documentId||doc.id===documentId);
  const queryLower = normalizeLibraryText(query);
  const docsById = new Map(allDocs.map((doc) => [doc.id, doc] as const));

  const keywords = libraryQueryWords(query);
  const plan=plannedLibraryQuery(topicQuery,searchPlan);
  if (keywords.length === 0 || allChunks.length === 0 || !plan.groups.length) {
    return [];
  }

  const expandedKeywords = [...new Set([...expandLibraryKeywords(keywords,queryLower),...plan.keywords].map(normalizeLibraryText))];
  const wantsFitzpatrick = /(fitz|fitzpatrick|фитц|фитцпатрик)/i.test(queryLower);

  const avgChunkLength =
    allChunks.reduce((sum, chunk) => sum + chunk.content.length, 0) / allChunks.length;

  const navigationPages=new Set(allChunks.filter(chunk=>isLibraryNavigationText(chunk.content)).map(chunk=>chunk.documentId+':'+chunk.pageId));
  const eligible=allChunks.map(chunk=>!navigationPages.has(chunk.documentId+':'+chunk.pageId)&&libraryTopicMatches(chunk.content,plan));
  const keywordScores = allChunks.map((chunk,index) =>
    eligible[index]?computeKeywordScore(chunk, queryLower, expandedKeywords, avgChunkLength):0
  );

  // Семантический сигнал — только если есть векторизованные чанки и модель доступна.
  const hasEmbeddings = allChunks.some((chunk) => chunk.embedding && chunk.embedding.length > 0);
  let semanticScores: number[] | null = null;
  if (hasEmbeddings && (semanticQuery||isEmbeddingSupported())) {
    try {
      const subject=searchPlan?searchPlan.subjects.flat().join(' '):libraryQueryWords(topicQuery).join(' ');
      const queryVector = await (semanticQuery??embedQuery)(subject||topicQuery);
      semanticScores = allChunks.map((chunk) =>
        chunk.embedding && chunk.embedding.length > 0
          ? dequantizedDot(queryVector, chunk.embedding)
          : Number.NEGATIVE_INFINITY
      );
    } catch (err) {
      console.warn('Семантический поиск недоступен, используем ключевые слова:', err);
      semanticScores = null;
    }
  }

  const semanticEligible=confidentLibrarySemanticScores((semanticScores??allChunks.map(()=>Number.NEGATIVE_INFINITY)).map((score,index)=>navigationPages.has(allChunks[index].documentId+':'+allChunks[index].pageId)?Number.NEGATIVE_INFINITY:score)).map((accepted,index)=>accepted&&(!searchPlan||eligible[index]));
  const maxKeyword = keywordScores.reduce((max,value)=>Math.max(max,value),0);
  const validSemantic = semanticScores
    ? semanticScores.filter((s,index) => (eligible[index]||semanticEligible[index])&&Number.isFinite(s))
    : [];
  const minSemantic = validSemantic.length ? validSemantic.reduce((min,value)=>Math.min(min,value),Infinity) : 0;
  const maxSemantic = validSemantic.length ? validSemantic.reduce((max,value)=>Math.max(max,value),-Infinity) : 0;

  const scoredChunks = allChunks.map((chunk, i) => {
    if(!eligible[i]&&!semanticEligible[i])return {content:chunk.content,score:0,chunk};
    const keywordNorm = maxKeyword > 0 ? keywordScores[i] / maxKeyword : 0;
    let combined = keywordNorm;

    if (semanticScores) {
      const sem = semanticScores[i];
      if (Number.isFinite(sem)) {
        const semanticNorm = librarySemanticScore(sem,minSemantic,maxSemantic);
        combined = maxKeyword > 0 ? KEYWORD_WEIGHT * keywordNorm + SEMANTIC_WEIGHT * semanticNorm : semanticNorm;
      }
    }

    // Явный запрос книги/атласа по названию: повышаем страницы из соответствующего
    // документа, чтобы модель не "теряла" нужную книгу из-за только текстового скоринга.
    const docName = String(docsById.get(chunk.documentId)?.name || '').toLowerCase();
    const nameHits = expandedKeywords.filter((word) => word.length >= 3 && docName.includes(word)).length;
    if (nameHits > 0 && combined > 0) {
      combined += Math.min(0.9, nameHits * 0.25);
    }
    if (combined > 0 && wantsFitzpatrick && /(fitz|fitzpatrick|фитц|фитцпатрик)/i.test(docName)) {
      combined += 1.2;
    }

    // Качество источника: чанк без pageId и без валидного документа чаще всего
    // оказывается "служебным мусором" (шаблоны/инструкции), а не реальным
    // фрагментом книги. Сильно понижаем его при ранжировании.
    const hasPageAnchor = Number.isFinite(Number(chunk.pageId));
    const hasDocumentName = Boolean(docsById.get(chunk.documentId)?.name);
    if (!hasPageAnchor) combined *= 0.35;
    if (!hasDocumentName) combined *= 0.5;

    return { content: chunk.content, score: combined, chunk };
  });

  let results = scoredChunks
    .filter((item,index) => item.score >= MIN_RELEVANCE_SCORE && (eligible[index]||semanticEligible[index]))
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.max(limit*3,limit));

  // Fallback: грубое совпадение по подстроке, но только в "настоящих" чанках
  // с привязкой к странице документа.
  if (results.length === 0 && allowSubstringFallback) {
    results = allChunks
      .filter((chunk) => {
        const contentLower = normalizeLibraryText(chunk.content);
        return !navigationPages.has(chunk.documentId+':'+chunk.pageId)&&libraryTopicMatches(chunk.content,plan)&&Number.isFinite(Number(chunk.pageId)) && keywords.some((word) => contentLower.includes(word));
      })
      .sort((a, b) => b.content.length - a.content.length)
      .slice(0, Math.max(limit*3,limit))
      .map((chunk) => ({ content: chunk.content, score: 0.1, chunk }));
  }

  // A changed or inaccessible folder book must not silently supply an old indexed excerpt.
  // Check only candidate documents, not every book in a potentially large library.
  const folderStates=new Map<string,LibraryFolderSourceState>();
  const current=[] as typeof results;
  for(const result of results){
    const doc=docsById.get(result.chunk.documentId);
    if(doc?.storage==='folder'){
      let state=folderStates.get(doc.id);
      if(!state){state=await checkLibraryFolderSource(doc);folderStates.set(doc.id,state);}
      if(state==='modified'||state==='unavailable')continue;
    }
    current.push(result);
  }
  const seen = new Set<string>();
  return current
    .filter((item) => {
      const key = item.content.replace(/\s+/g, ' ').trim().toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, limit)
    .map((item) => {
      const doc = docsById.get(item.chunk.documentId);
      return {
        content: item.content,
        chunkId: item.chunk.id,
        mode: semanticScores ? 'hybrid' : 'keyword',
        documentId: item.chunk.documentId,
        documentName: doc?.name,
        pageId: item.chunk.pageId,
        tags: item.chunk.tags,
        score: item.score,
        topicMatch:libraryTopicMatches(item.content,plan)?'lexical':'semantic',
      } satisfies LibrarySearchHit;
    });
}

export async function searchLibraryLocal(query: string, limit: number = 3): Promise<string[]> {
  const hits = await searchLibraryLocalWithMeta(query, limit);
  return hits.map(hit => hit.content);
}



/** OCR pages replace only earlier OCR of that page, preserving original text chunks. */
export async function saveLibraryPageOcr(documentId:string,page:number,text:string){
 const db=await openLibraryDB();
  assertWorkspaceCurrent();
 await new Promise<void>((resolve,reject)=>{
  const transaction=db.transaction([CHUNKS_STORE,DOCS_STORE],'readwrite');
  const chunks=transaction.objectStore(CHUNKS_STORE),docs=transaction.objectStore(DOCS_STORE);
  const request=chunks.index('documentId').getAll(documentId);
  request.onsuccess=()=>{
   const rows=request.result as LibraryChunk[];
   const prefix=`${documentId}_ocr_${page}_`;
   rows.filter(row=>row.id.startsWith(prefix)).forEach(row=>chunks.delete(row.id));
   let added=0;for(let offset=0;offset<text.length;offset+=1000){const content=text.slice(offset,offset+1300).trim();if(content){chunks.put({id:prefix+added++,documentId,pageId:page,content,sourceType:'text'});}}
   const docRequest=docs.get(documentId);docRequest.onsuccess=()=>{const doc=docRequest.result as LibraryDocument|undefined;if(doc)docs.put({...doc,chunksCount:rows.filter(row=>!row.id.startsWith(prefix)).length+added,vectorized:false});};
  };
  transaction.oncomplete=()=>resolve();transaction.onerror=()=>reject(transaction.error);
 });
}
