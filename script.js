import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  updateDoc
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {
  getDownloadURL,
  getStorage,
  ref,
  uploadBytes
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";
import {
  GoogleAuthProvider,
  getAuth,
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDgeU7TODfBiXCoEhEtjvdL_vVjsMD4fJ4",
  authDomain: "bedtime-story-chooser.firebaseapp.com",
  projectId: "bedtime-story-chooser",
  storageBucket: "bedtime-story-chooser.firebasestorage.app",
  messagingSenderId: "527982602253",
  appId: "1:527982602253:web:4113d78c70dae048410d44",
  measurementId: "G-EL7KZ2GF5J"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const storage = getStorage(app);
const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
const booksCollection = collection(db, "books");

let books = [];
let hasStartedBookSync = false;

const pickBookBtn = document.getElementById("pickBookBtn");
const signInBtn = document.getElementById("signInBtn");
const appControls = document.getElementById("appControls");
const manageBooksToggleBtn = document.getElementById("manageBooksToggleBtn");
const bookCount = document.getElementById("bookCount");
const manageBooksContent = document.getElementById("manageBooksContent");
const addBookToggleBtn = document.getElementById("addBookToggleBtn");
const addBookContent = document.getElementById("addBookContent");
const result = document.getElementById("result");
const bookTitle = document.getElementById("bookTitle");
const bookCover = document.getElementById("bookCover");
const addBookForm = document.getElementById("addBookForm");
const titleInput = document.getElementById("titleInput");
const coverSourceUrl = document.getElementById("coverSourceUrl");
const coverSourceUpload = document.getElementById("coverSourceUpload");
const coverUrlGroup = document.getElementById("coverUrlGroup");
const coverUploadGroup = document.getElementById("coverUploadGroup");
const coverInput = document.getElementById("coverInput");
const coverFileInput = document.getElementById("coverFileInput");
const editCoverFileInput = document.getElementById("editCoverFileInput");
const coverPreviewGroup = document.getElementById("coverPreviewGroup");
const coverPreviewImage = document.getElementById("coverPreviewImage");
const bookList = document.getElementById("bookList");
const formMessage = document.getElementById("formMessage");
let pendingEditBookId = null;

function chooseRandomBook() {
  if (books.length === 0) {
    return null;
  }
  const randomIndex = Math.floor(Math.random() * books.length);
  return books[randomIndex];
}

pickBookBtn.addEventListener("click", () => {
  const selectedBook = chooseRandomBook();
  if (!selectedBook) {
    bookTitle.textContent = "Add at least one book first.";
    bookCover.removeAttribute("src");
    bookCover.alt = "";
    result.classList.remove("hidden");
    return;
  }

  bookTitle.textContent = selectedBook.title;
  bookCover.src = selectedBook.cover;
  bookCover.alt = `Front cover of ${selectedBook.title}`;
  result.classList.remove("hidden");
});

function renderBookList() {
  bookList.innerHTML = "";
  bookCount.textContent = String(books.length);

  books.forEach((book) => {
    const item = document.createElement("li");
    item.className = "book-item";

    const title = document.createElement("span");
    title.className = "book-item-title";
    title.textContent = book.title;

    const actions = document.createElement("div");
    actions.className = "book-item-actions";

    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.className = "edit-book-btn";
    editButton.textContent = "Edit Picture";
    editButton.addEventListener("click", () => {
      editBookPicture(book.id);
    });

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "delete-book-btn";
    deleteButton.textContent = "Remove";
    deleteButton.addEventListener("click", async () => {
      const confirmed = window.confirm(`Remove "${book.title}" from the list?`);
      if (!confirmed) {
        return;
      }

      try {
        await deleteDoc(doc(db, "books", book.id));
      } catch {
        alert("Could not remove this book. Please try again.");
      }
    });

    actions.appendChild(editButton);
    actions.appendChild(deleteButton);

    item.appendChild(title);
    item.appendChild(actions);
    bookList.appendChild(item);
  });
}

addBookForm.addEventListener("submit", (event) => {
  handleAddBook(event);
});

signInBtn.addEventListener("click", () => {
  startGoogleSignIn();
});

manageBooksToggleBtn.addEventListener("click", () => {
  manageBooksContent.classList.toggle("hidden");
});

addBookToggleBtn.addEventListener("click", () => {
  addBookContent.classList.toggle("hidden");
});

coverSourceUrl.addEventListener("change", updateCoverSourceUI);
coverSourceUpload.addEventListener("change", updateCoverSourceUI);
coverInput.addEventListener("input", updateCoverPreviewFromUrl);
coverFileInput.addEventListener("change", updateCoverPreviewFromFile);
editCoverFileInput.addEventListener("change", handleEditFileSelection);

function showFormMessage(message) {
  formMessage.textContent = message;
  formMessage.classList.remove("hidden");
}

function clearFormMessage() {
  formMessage.textContent = "";
  formMessage.classList.add("hidden");
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Unable to read selected image."));
    reader.readAsDataURL(file);
  });
}

function getSelectedCoverSource() {
  return coverSourceUpload.checked ? "upload" : "url";
}

function hideCoverPreview() {
  coverPreviewImage.removeAttribute("src");
  coverPreviewGroup.classList.add("hidden");
}

function showCoverPreview(src) {
  if (!src) {
    hideCoverPreview();
    return;
  }
  coverPreviewImage.src = src;
  coverPreviewGroup.classList.remove("hidden");
}

function updateCoverPreviewFromUrl() {
  if (getSelectedCoverSource() !== "url") {
    return;
  }

  const coverUrl = coverInput.value.trim();
  if (!coverUrl) {
    hideCoverPreview();
    return;
  }

  showCoverPreview(coverUrl);
}

async function updateCoverPreviewFromFile() {
  if (getSelectedCoverSource() !== "upload") {
    return;
  }

  const coverFile = coverFileInput.files[0];
  if (!coverFile || !coverFile.type.startsWith("image/")) {
    hideCoverPreview();
    return;
  }

  try {
    const fileDataUrl = await fileToDataUrl(coverFile);
    showCoverPreview(fileDataUrl);
  } catch {
    hideCoverPreview();
  }
}

function updateCoverSourceUI() {
  const source = getSelectedCoverSource();
  clearFormMessage();

  if (source === "upload") {
    coverUrlGroup.classList.add("hidden");
    coverUploadGroup.classList.remove("hidden");
    coverInput.value = "";
    updateCoverPreviewFromFile();
    return;
  }

  coverUploadGroup.classList.add("hidden");
  coverUrlGroup.classList.remove("hidden");
  coverFileInput.value = "";
  updateCoverPreviewFromUrl();
}

async function handleAddBook(event) {
  event.preventDefault();
  clearFormMessage();

  const title = titleInput.value.trim();
  const coverUrl = coverInput.value.trim();
  const coverFile = coverFileInput.files[0];
  const selectedSource = getSelectedCoverSource();

  if (!title) {
    showFormMessage("Please enter a book title.");
    return;
  }

  let cover = "";

  if (selectedSource === "upload") {
    if (!coverFile) {
      showFormMessage("Please upload a cover image.");
      return;
    }
    if (!coverFile.type.startsWith("image/")) {
      showFormMessage("Please upload an image file.");
      return;
    }

    try {
      cover = await uploadCoverFile(coverFile);
    } catch {
      showFormMessage("Could not upload that image. Try another file.");
      return;
    }
  } else {
    if (!coverUrl) {
      showFormMessage("Please enter a cover image URL.");
      return;
    }
    cover = coverUrl;
  }

  try {
    await addDoc(booksCollection, {
      title,
      cover
    });
    addBookForm.reset();
    hideCoverPreview();
    updateCoverSourceUI();
  } catch {
    showFormMessage("Could not save this book. Please try again.");
  }
}

function editBookPicture(bookId) {
  const newCoverUrl = window.prompt(
    "Paste a new cover image URL. Leave blank and press OK to upload a new image instead.",
    ""
  );

  if (newCoverUrl === null) {
    return;
  }

  const trimmedUrl = newCoverUrl.trim();
  if (trimmedUrl) {
    updateBookCover(bookId, trimmedUrl);
    return;
  }

  pendingEditBookId = bookId;
  editCoverFileInput.value = "";
  editCoverFileInput.click();
}

async function handleEditFileSelection() {
  const selectedFile = editCoverFileInput.files[0];
  if (pendingEditBookId === null || !selectedFile) {
    pendingEditBookId = null;
    return;
  }

  if (!selectedFile.type.startsWith("image/")) {
    alert("Please upload an image file.");
    pendingEditBookId = null;
    return;
  }

  try {
    const imageUrl = await uploadCoverFile(selectedFile);
    await updateBookCover(pendingEditBookId, imageUrl);
  } catch {
    alert("Could not upload that image. Try another file.");
  } finally {
    pendingEditBookId = null;
    editCoverFileInput.value = "";
  }
}

async function updateBookCover(bookId, coverUrl) {
  try {
    await updateDoc(doc(db, "books", bookId), { cover: coverUrl });
  } catch {
    alert("Could not update this cover. Please try again.");
  }
}

async function uploadCoverFile(file) {
  const safeName = file.name.replace(/\s+/g, "-");
  const filePath = `book-covers/${Date.now()}-${safeName}`;
  const fileRef = ref(storage, filePath);
  await uploadBytes(fileRef, file);
  return getDownloadURL(fileRef);
}

function startBookSync() {
  if (hasStartedBookSync) {
    return;
  }
  hasStartedBookSync = true;

  onSnapshot(
    booksCollection,
    (snapshot) => {
      books = snapshot.docs.map((entry) => ({
        id: entry.id,
        ...entry.data()
      }));
      renderBookList();
    },
    () => {
      alert("Could not sync books from Firebase.");
    }
  );
}

async function startGoogleSignIn() {
  try {
    await signInWithPopup(auth, googleProvider);
  } catch (error) {
    if (error && error.code === "auth/popup-blocked") {
      await signInWithRedirect(auth, googleProvider);
      return;
    }
    alert("Google sign-in failed. Please try again.");
  }
}

function setupAuthStateListener() {
  onAuthStateChanged(auth, (user) => {
    if (user) {
      signInBtn.classList.add("hidden");
      appControls.classList.remove("hidden");
      startBookSync();
      return;
    }

    books = [];
    renderBookList();
    appControls.classList.add("hidden");
    manageBooksContent.classList.add("hidden");
    addBookContent.classList.add("hidden");
    result.classList.add("hidden");
    signInBtn.classList.remove("hidden");
  });
}

async function initializeAuth() {
  try {
    await getRedirectResult(auth);
  } catch {
    alert("Google sign-in redirect failed. Please try again.");
  }
  setupAuthStateListener();
}

updateCoverSourceUI();
initializeAuth();
