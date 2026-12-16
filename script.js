"use strict";

// Small DOM and API helpers
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const state = {
  me: null, users: [], view: "home", profileId: null,
  register: false, search: "", revision: 0
};
let toastTimer;
let pendingMedia = null;
let mediaPreviewUrl = null;
let pendingAvatar = null;
let avatarPreviewUrl = null;
let editingUser = null;
const photoTypes = ["image/jpeg", "image/png", "image/webp"];
const videoTypes = ["video/mp4", "video/webm"];

async function api(url, method = "GET", data) {
  const options = { method, credentials: "same-origin" };
  if (data instanceof FormData) {
    options.body = data;
  } else if (data !== undefined) {
    options.headers = { "Content-Type": "application/json" };
    options.body = JSON.stringify(data);
  }
  const response = await fetch("/api" + url, options);
  const result = await response.json();
  if (!response.ok) {
    const error = new Error(result.message || "Request failed.");
    error.status = response.status;
    throw error;
  }
  return result;
}
function notify(message, error = false) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.toggle("error", error);
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 4000);
}
function handleError(error) {
  if (error.status === 401 && state.me) {
    showAuth();
    notify("Your session expired. Please sign in again.", true);
  } else {
    notify(error.message || "Could not reach the server.", true);
  }
}
function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
function avatar(node, user) {
  const name = user.name || user.username || "Member";
  node.textContent = name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join("").toUpperCase() || "?";
  const palette = [["#e6d8fb","#5d3db1"],["#d8e8f6","#355e89"],["#f9dfd6","#9d4d42"],["#d9eee5","#287353"],["#f7e4bd","#896219"]];
  const index = Math.abs(Number(user.id || user.user_id || 0)) % palette.length;
  [node.style.background, node.style.color] = palette[index];
  const url = safeUploadUrl(user.avatar);
  if (url) {
    const image = element("img", "avatar-image");
    image.src = url;
    image.alt = "";
    image.addEventListener("error", () => image.remove());
    node.append(image);
  }
}
function safeUploadUrl(url) {
  return typeof url === "string" && /^\/uploads\/[0-9a-f-]+\.(jpg|png|webp|mp4|webm)$/i.test(url) ? url : "";
}
function makeMedia(url, type) {
  if (type === "video") {
    const video = element("video", "media-video");
    video.controls = true;
    video.preload = "metadata";
    video.playsInline = true;
    video.src = url;
    return video;
  }
  const image = element("img", "media-image");
  image.src = url;
  image.alt = "Photo shared by a LoopSpace member";
  image.loading = "lazy";
  return image;
}
function validateUpload(file, imagesOnly = false) {
  if (!file) return false;
  const image = photoTypes.includes(file.type);
  const video = videoTypes.includes(file.type);
  if (!image && (!video || imagesOnly)) {
    notify(imagesOnly ? "Choose a JPG, PNG or WebP photo." : "Choose a JPG, PNG, WebP, MP4 or WebM file.", true);
    return false;
  }
  if (file.size > (image ? 8 : 30) * 1024 * 1024) {
    notify(image ? "Photos must be 8 MB or less." : "Videos must be 30 MB or less.", true);
    return false;
  }
  return true;
}
function clearMedia() {
  if (mediaPreviewUrl) URL.revokeObjectURL(mediaPreviewUrl);
  mediaPreviewUrl = null;
  pendingMedia = null;
  $("#mediaInput").value = "";
  $("#mediaPreview").hidden = true;
  $("#previewContent").replaceChildren();
  $("#mediaFilename").textContent = "";
}
$("#choosePhoto").addEventListener("click", () => {
  $("#mediaInput").accept = photoTypes.join(",");
  $("#mediaInput").click();
});
$("#chooseVideo").addEventListener("click", () => {
  $("#mediaInput").accept = videoTypes.join(",");
  $("#mediaInput").click();
});
$("#mediaInput").addEventListener("change", () => {
  const file = $("#mediaInput").files[0];
  if (!file || !validateUpload(file)) return;
  clearMedia();
  pendingMedia = file;
  mediaPreviewUrl = URL.createObjectURL(file);
  $("#previewContent").append(makeMedia(mediaPreviewUrl, file.type.startsWith("video/") ? "video" : "image"));
  $("#mediaFilename").textContent = file.name + " · " + (file.size / 1024 / 1024).toFixed(1) + " MB";
  $("#mediaPreview").hidden = false;
});
$("#removeMedia").addEventListener("click", clearMedia);

function clearAvatarPreview() {
  if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
  avatarPreviewUrl = null;
  pendingAvatar = null;
}
function renderEditAvatar() {
  if (!editingUser) return;
  const node = $("#editAvatarPreview");
  avatar(node, { ...editingUser, avatar: $("#removeAvatar").checked || pendingAvatar ? "" : editingUser.avatar });
  if (pendingAvatar && avatarPreviewUrl) {
    const image = element("img", "avatar-image");
    image.alt = "Profile picture preview";
    image.src = avatarPreviewUrl;
    node.append(image);
  }
}
$("#avatarInput").addEventListener("change", () => {
  const file = $("#avatarInput").files[0];
  if (!file || !validateUpload(file, true)) {
    $("#avatarInput").value = "";
    return;
  }
  clearAvatarPreview();
  pendingAvatar = file;
  avatarPreviewUrl = URL.createObjectURL(file);
  $("#removeAvatar").checked = false;
  renderEditAvatar();
});
$("#removeAvatar").addEventListener("change", () => {
  if ($("#removeAvatar").checked) {
    clearAvatarPreview();
    $("#avatarInput").value = "";
  }
  renderEditAvatar();
});
$("#editDialog").addEventListener("close", () => {
  clearAvatarPreview();
  editingUser = null;
});
function dateText(value) {
  if (!value) return "";
  const date = new Date(value.replace(" ", "T") + (value.includes("Z") ? "" : "Z"));
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(undefined, {
    month: "short", day: "numeric", hour: "numeric", minute: "2-digit"
  });
}
function emptyCard(symbol, title, message) {
  const box = element("div", "card empty");
  const mark = element("div","empty-symbol",symbol);
  mark.setAttribute("aria-hidden","true");
  box.append(mark, element("strong","",title), element("p","",message));
  return box;
}
function busy(button, value) {
  button.disabled = value;
}

// Registration and login
function setAuthMode(register) {
  state.register = register;
  $("#registerFields").hidden = !register;
  for (const input of $$("#registerFields input")) {
    input.required = register;
    input.disabled = !register;
  }
  $("#authTitle").textContent = register ? "Join the circle." : "Welcome back.";
  $("#authDescription").textContent = register
    ? "Make your own space and meet new people."
    : "Sign in and pick up where you left off.";
  $("#emailLabel").textContent = register ? "Email address" : "Email or username";
  $("#email").type = register ? "email" : "text";
  $("#email").placeholder = register ? "you@example.com" : "Enter your email or username";
  $("#password").autocomplete = register ? "new-password" : "current-password";
  $("#password").minLength = register ? 8 : 0;
  $("#authSubmit").textContent = register ? "Create account →" : "Sign in →";
  $("#switchText").textContent = register ? "Already a member?" : "New to LoopSpace?";
  $("#authToggle").textContent = register ? "Sign in" : "Create an account";
  $("#authError").textContent = "";
}
function showAuth() {
  state.me = null;
  state.users = [];
  state.revision++;
  $("#app").hidden = true;
  $("#auth").hidden = false;
  $("#authForm").reset();
  $("#postContent").value = "";
  $("#charCount").textContent = "0 / 2000";
  clearMedia();
  if ($("#editDialog").open) $("#editDialog").close();
  setAuthMode(false);
}
$("#authToggle").addEventListener("click", () => setAuthMode(!state.register));
$("#authForm").addEventListener("submit", async event => {
  event.preventDefault();
  const button = $("#authSubmit");
  busy(button, true);
  $("#authError").textContent = "";
  const email = $("#email").value.trim();
  const password = $("#password").value;
  try {
    if (state.register) {
      const result = await api("/register", "POST", {
        name: $("#name").value.trim(),
        username: $("#username").value.trim(),
        email, password
      });
      $("#authForm").reset();
      setAuthMode(false);
      $("#email").value = email;
      $("#password").focus();
      notify(result.message);
    } else {
      const result = await api("/login", "POST", { email, password });
      $("#authForm").reset();
      await showApplication(result.user);
      notify(result.message);
    }
  } catch (error) {
    $("#authError").textContent = error.message;
  } finally {
    busy(button, false);
  }
});
$("#logout").addEventListener("click", async () => {
  try {
    await api("/logout", "POST");
    showAuth();
    notify("Signed out successfully.");
  } catch (error) { handleError(error); }
});

function updateIdentity() {
  const me = state.me;
  if (!me) return;
  $("#headerName").textContent = me.name;
  $("#sideName").textContent = me.name;
  $("#sideUsername").textContent = "@" + me.username;
  $("#welcomeName").textContent = "Hi, " + me.name.split(/\s+/)[0] + "!";
  for (const selector of ["#headerAvatar","#sideAvatar","#composerAvatar"]) {
    avatar($(selector),me);
  }
}
async function showApplication(me) {
  state.me = me;
  state.search = "";
  $("#globalSearch").value = "";
  $("#peopleSearch").value = "";
  $("#auth").hidden = true;
  $("#app").hidden = false;
  updateIdentity();
  await navigate("home");
}
async function refreshUsers() {
  state.users = await api("/users");
  renderSuggestions();
  if (state.view === "discover") renderPeople();
}

// Navigation and feed
async function navigate(view, profileId = null) {
  if (!state.me) return;
  const revision = ++state.revision;
  state.view = view;
  state.profileId = view === "profile" ? Number(profileId || state.me.id) : null;
  for (const button of $$("[data-view]")) {
    const ownProfile = view !== "profile" || state.profileId === Number(state.me.id);
    button.classList.toggle("active", button.dataset.view === view && ownProfile);
  }
  const feed = view === "home" || view === "following";
  $("#feedView").hidden = !feed;
  $("#discoverView").hidden = view !== "discover";
  $("#profileView").hidden = view !== "profile";
  if (feed) {
    $("#feedTitle h1").textContent = view === "following" ? "Following" : "Home feed";
    $("#composer").hidden = view === "following";
    $("#feedList").replaceChildren(element("div","card empty","Loading posts…"));
  }
  if (view === "profile") {
    $("#profileCard").replaceChildren(element("div","empty","Loading profile…"));
    $("#profilePosts").replaceChildren();
  }
  if (view === "discover") $("#peopleSearch").value = state.search;
  window.scrollTo({ top: 0, behavior: "instant" });
  try {
    await refreshUsers();
    if (revision !== state.revision) return;
    if (feed) await loadFeed(revision);
    if (view === "profile") await loadProfile(state.profileId, revision);
    if (view === "discover") renderPeople();
  } catch (error) { handleError(error); }
}
$$("[data-view]").forEach(button => button.addEventListener("click", () => {
  if (button.dataset.view === "discover") state.search = "";
  navigate(button.dataset.view);
}));
$("#brandHome").addEventListener("click", () => navigate("home"));
$("#headerProfile").addEventListener("click", () => navigate("profile"));
$("#seeAll").addEventListener("click", () => { state.search = ""; navigate("discover"); });
$("#refreshFeed").addEventListener("click", () => navigate(state.view));
$("#newPost").addEventListener("click", async () => {
  await navigate("home");
  $("#postContent").focus();
});
$("#postContent").addEventListener("input", () => {
  $("#charCount").textContent = $("#postContent").value.length + " / 2000";
});
$("#publishPost").addEventListener("click", async () => {
  const content = $("#postContent").value.trim();
  if (!content && !pendingMedia) { notify("Write something or choose a photo/video.", true); return; }
  const button = $("#publishPost");
  busy(button,true);
  try {
    const form = new FormData();
    form.append("content", content);
    if (pendingMedia) form.append("media", pendingMedia);
    const result = await api("/posts","POST",form);
    $("#postContent").value = "";
    $("#charCount").textContent = "0 / 2000";
    clearMedia();
    notify(result.message);
    if (state.view === "home" || state.view === "following") await loadFeed(state.revision);
  } catch (error) { handleError(error); }
  finally { busy(button,false); }
});
async function loadFeed(revision = state.revision) {
  let posts = await api("/posts");
  if (revision !== state.revision) return;
  if (state.view === "following") {
    const followed = new Set(state.users.filter(user => user.following).map(user => Number(user.id)));
    posts = posts.filter(post => followed.has(Number(post.user_id)));
  }
  const list = $("#feedList");
  renderPosts(list, posts, state.view === "following"
    ? ["◎","Nothing in your circle yet","Follow people in Discover to see their posts here."]
    : ["✳","Your feed is ready","Start the conversation by sharing your first post."]);
}

function renderPosts(container, posts, empty) {
  container.replaceChildren();
  if (!posts.length) {
    container.append(emptyCard(...empty));
    return;
  }
  for (const post of posts) container.append(createPost(post));
}
function createPost(post) {
  const card = $("#postTemplate").content.firstElementChild.cloneNode(true);
  const author = {id:post.user_id,name:post.name,username:post.username,avatar:post.avatar};
  avatar($(".avatar",card),author);
  $(".author-name",card).textContent = post.name;
  $(".post-meta",card).textContent = "@" + post.username + " · " + dateText(post.created_at);
  $(".post-content",card).textContent = post.content;
  $(".post-content",card).hidden = !post.content;
  const url = safeUploadUrl(post.media_url);
  if (url && ["image","video"].includes(post.media_type)) {
    const media = $(".post-media",card);
    media.append(makeMedia(url, post.media_type));
    media.hidden = false;
  }
  $$(".profile-link",card).forEach(button => button.addEventListener("click",()=>navigate("profile",post.user_id)));

  const like = $(".like-button",card);
  const comment = $(".comment-button",card);
  const commentArea = $(".comment-area",card);
  function renderLike() {
    like.classList.toggle("liked", Boolean(post.liked));
    like.setAttribute("aria-pressed", Boolean(post.liked));
    $(".heart",like).textContent = post.liked ? "♥" : "♡";
    $(".like-count",like).textContent = post.likes_count;
  }
  renderLike();
  $(".comment-count",comment).textContent = post.comments_count;
  like.addEventListener("click",async()=>{
    busy(like,true);
    try {
      const result = await api("/posts/" + post.id + "/like","POST");
      if (Boolean(post.liked) !== Boolean(result.liked)) {
        post.likes_count = Math.max(0, Number(post.likes_count) + (result.liked ? 1 : -1));
      }
      post.liked = result.liked;
      renderLike();
    } catch (error) { handleError(error); }
    finally { busy(like,false); }
  });
  async function renderComments() {
    const comments = await api("/posts/" + post.id + "/comments");
    const list = $(".comments-list",card);
    list.replaceChildren();
    if (!comments.length) list.append(element("p","small-empty","Be the first to comment."));
    for (const item of comments) {
      const row = element("div","comment");
      const icon = element("span","avatar");
      avatar(icon,{id:item.user_id,name:item.name,avatar:item.avatar});
      const bubble = element("div","comment-bubble");
      bubble.append(element("strong","",item.name),element("p","",item.content));
      row.append(icon,bubble);
      list.append(row);
    }
    post.comments_count = comments.length;
    $(".comment-count",comment).textContent = comments.length;
  }
  comment.addEventListener("click",async()=>{
    commentArea.hidden = !commentArea.hidden;
    comment.setAttribute("aria-expanded", !commentArea.hidden);
    if (!commentArea.hidden) {
      try { await renderComments(); } catch (error) { handleError(error); }
    }
  });
  $(".comment-form",card).addEventListener("submit",async event=>{
    event.preventDefault();
    const input = $(".comment-input",card);
    const content = input.value.trim();
    if (!content) return;
    const button = $("button[type=submit]",event.currentTarget);
    busy(button,true);
    try {
      await api("/posts/" + post.id + "/comments","POST",{content});
      input.value = "";
      await renderComments();
    } catch (error) { handleError(error); }
    finally { busy(button,false); }
  });
  const del = $(".delete-post",card);
  del.hidden = Number(post.user_id) !== Number(state.me.id);
  del.addEventListener("click",async()=>{
    if (!confirm("Delete this post permanently?")) return;
    busy(del,true);
    try {
      const result = await api("/posts/" + post.id,"DELETE");
      notify(result.message);
      if (state.view === "profile") await loadProfile(state.profileId,state.revision);
      else await loadFeed(state.revision);
    } catch (error) { handleError(error); }
    finally { busy(del,false); }
  });
  return card;
}

// Discover and follow members
function makePerson(user) {
  const row = element("div","person");
  const icon = element("button","avatar");
  icon.setAttribute("aria-label","Open " + user.name + "'s profile");
  avatar(icon,user);
  icon.onclick = ()=>navigate("profile",user.id);
  const info = element("div","person-info");
  const name = element("button","person-name",user.name);
  name.onclick = ()=>navigate("profile",user.id);
  info.append(name,element("span","muted","@" + user.username));
  const follow = makeFollowButton(user);
  row.append(icon,info,follow);
  return row;
}
function makeFollowButton(user) {
  const button = element("button","follow-btn",user.following ? "Following" : "Follow");
  button.classList.toggle("following",Boolean(user.following));
  button.setAttribute("aria-pressed",Boolean(user.following));
  button.onclick = async()=>{
    busy(button,true);
    try {
      const result = await api("/users/" + user.id + "/follow","POST");
      notify(result.following ? "You are now following " + user.name : "Unfollowed " + user.name);
      await refreshUsers();
      if (state.view === "profile" && Number(state.profileId) === Number(user.id)) {
        await loadProfile(state.profileId,state.revision);
      } else if (state.view === "following") {
        await loadFeed(state.revision);
      }
    } catch (error) { handleError(error); }
    finally { busy(button,false); }
  };
  return button;
}
function renderSuggestions() {
  const list = $("#suggestionsList");
  list.replaceChildren();
  const users = state.users.filter(user=>!user.following).slice(0,4);
  if (!users.length) {
    list.append(element("p","small-empty",state.users.length
      ? "You're all caught up. Discover your connections anytime."
      : "No other members yet. Invite a friend or register a second account to try following."));
  } else users.forEach(user=>list.append(makePerson(user)));
}
function renderPeople() {
  const list = $("#peopleList");
  const query = state.search.toLowerCase().trim();
  const users = state.users.filter(user=>(user.name + " " + user.username).toLowerCase().includes(query));
  list.replaceChildren();
  if (!users.length) list.append(element("p","small-empty",query ? "No matching members." : "No other members yet."));
  else users.forEach(user=>list.append(makePerson(user)));
}
$("#globalSearch").addEventListener("input",()=>{
  state.search = $("#globalSearch").value;
  if (state.view !== "discover") navigate("discover");
  else {
    $("#peopleSearch").value = state.search;
    renderPeople();
  }
});
$("#peopleSearch").addEventListener("input",()=>{
  state.search = $("#peopleSearch").value;
  $("#globalSearch").value = state.search;
  renderPeople();
});

// Profile page
async function loadProfile(id,revision) {
  const [user,posts] = await Promise.all([
    api("/users/" + id), api("/posts?userId=" + id)
  ]);
  if (revision !== state.revision) return;
  const own = Number(user.id) === Number(state.me.id);
  $("#profileHeading").textContent = own ? "My profile" : user.name;
  const top = element("div","profile-top");
  const icon = element("span","avatar");
  avatar(icon,user);
  top.append(icon);
  if (own) {
    const edit = element("button","outline small","Edit profile");
    edit.onclick = () => {
      $("#editName").value = user.name;
      $("#editBio").value = user.bio || "";
      clearAvatarPreview();
      editingUser = user;
      $("#avatarInput").value = "";
      $("#removeAvatar").checked = false;
      renderEditAvatar();
      $("#editDialog").showModal();
    };
    top.append(edit);
  } else {
    top.append(makeFollowButton(user));
  }
  const body = element("div","profile-body");
  const stats = element("div","profile-stats");
  for (const [number,label] of [
    [user.posts_count,"Posts"],[user.followers_count,"Followers"],[user.following_count,"Following"]
  ]) {
    const stat = element("span");
    stat.append(element("strong","",number),document.createTextNode(label));
    stats.append(stat);
  }
  body.append(top,element("h2","",user.name),element("p","muted","@" + user.username),
    element("p","profile-bio",user.bio || (own ? "Add a bio to introduce yourself." : "No bio yet.")),stats);
  $("#profileCard").replaceChildren(element("div","profile-cover"),body);
  renderPosts($("#profilePosts"),posts,["✳","No posts yet",own ? "Share your first post from the home feed." : "This member has not shared anything yet."]);
}
$("#closeEdit").addEventListener("click",()=>$("#editDialog").close());
$("#editForm").addEventListener("submit",async event=>{
  event.preventDefault();
  const button = $("#saveProfile");
  busy(button,true);
  try {
    const form = new FormData();
    form.append("name", $("#editName").value.trim());
    form.append("bio", $("#editBio").value.trim());
    form.append("removeAvatar", String($("#removeAvatar").checked));
    if (pendingAvatar) form.append("avatar",pendingAvatar);
    const result = await api("/profile","PUT",form);
    state.me = result.user;
    updateIdentity();
    $("#editDialog").close();
    notify(result.message);
    await loadProfile(state.me.id,state.revision);
  } catch (error) { handleError(error); }
  finally { busy(button,false); }
});

// Reuse the session when the page is refreshed.
(async function start() {
  try {
    const me = await api("/me");
    await showApplication(me);
  } catch (error) {
    showAuth();
    if (error.status !== 401) notify("Unable to connect. Check that node server.js is running.",true);
  }
})();
