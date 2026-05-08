const storageKey = "bedtimeBooks";

let books = loadBooks();

const pickBookBtn = document.getElementById("pickBookBtn");
const manageBooksToggleBtn = document.getElementById("manageBooksToggleBtn");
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
let pendingEditIndex = null;

function loadBooks() {
  const savedBooks = localStorage.getItem(storageKey);
  if (!savedBooks) {
    return [];
  }

  try {
    const parsed = JSON.parse(savedBooks);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed;
  } catch {
    return [];
  }
}

function saveBooks() {
  localStorage.setItem(storageKey, JSON.stringify(books));
}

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

  books.forEach((book, index) => {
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
      editBookPicture(index);
    });

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "delete-book-btn";
    deleteButton.textContent = "Remove";
    deleteButton.addEventListener("click", () => {
      books.splice(index, 1);
      saveBooks();
      renderBookList();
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
      cover = await fileToDataUrl(coverFile);
    } catch {
      showFormMessage("Could not read that image. Try another file.");
      return;
    }
  } else {
    if (!coverUrl) {
      showFormMessage("Please enter a cover image URL.");
      return;
    }
    cover = coverUrl;
  }

  books.push({ title, cover });
  saveBooks();
  renderBookList();
  addBookForm.reset();
  hideCoverPreview();
  updateCoverSourceUI();
}

function editBookPicture(index) {
  const newCoverUrl = window.prompt(
    "Paste a new cover image URL. Leave blank and press OK to upload a new image instead.",
    ""
  );

  if (newCoverUrl === null) {
    return;
  }

  const trimmedUrl = newCoverUrl.trim();
  if (trimmedUrl) {
    books[index].cover = trimmedUrl;
    saveBooks();
    renderBookList();
    return;
  }

  pendingEditIndex = index;
  editCoverFileInput.value = "";
  editCoverFileInput.click();
}

async function handleEditFileSelection() {
  const selectedFile = editCoverFileInput.files[0];
  if (pendingEditIndex === null || !selectedFile) {
    pendingEditIndex = null;
    return;
  }

  if (!selectedFile.type.startsWith("image/")) {
    alert("Please upload an image file.");
    pendingEditIndex = null;
    return;
  }

  try {
    const fileDataUrl = await fileToDataUrl(selectedFile);
    books[pendingEditIndex].cover = fileDataUrl;
    saveBooks();
    renderBookList();
  } catch {
    alert("Could not read that image. Try another file.");
  } finally {
    pendingEditIndex = null;
    editCoverFileInput.value = "";
  }
}

updateCoverSourceUI();
renderBookList();
