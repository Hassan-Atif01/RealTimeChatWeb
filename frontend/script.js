
const SERVER_URL = "wss://realtimechatweb-production.up.railway.app/ws";

const login = document.getElementById("login");
const chat = document.getElementById("chat");
const usernameInput = document.getElementById("username");
const joinBtn = document.getElementById("joinBtn");
const connectionStatus = document.getElementById("status");
const messages = document.getElementById("messages");
const usersList = document.getElementById("users");
const recipient = document.getElementById("recipient");
const messageInput = document.getElementById("message");
const sendBtn = document.getElementById("sendBtn");

let socket;
let myUsername = "";

function addMessage(content, className = "message") {
    const div = document.createElement("div");
    div.className = className;
    div.textContent = content;
    messages.appendChild(div);
    messages.scrollTop = messages.scrollHeight;
}

function updateUsers(users) {
    usersList.replaceChildren();
    recipient.replaceChildren();

    const groupOption = document.createElement("option");
    groupOption.value = "";
    groupOption.textContent = "Everyone (Group)";
    recipient.appendChild(groupOption);

    users.forEach(user => {
        const li = document.createElement("li");
        li.textContent = user === myUsername ? user + " (You)" : user;
        usersList.appendChild(li);

        if (user !== myUsername) {
            const option = document.createElement("option");
            option.value = user;
            option.textContent = user;
            recipient.appendChild(option);
        }
    });
}

function joinChat() {
        if (socket && socket.readyState !== WebSocket.CLOSED) {
        return;
    }
    myUsername = usernameInput.value.trim();

    if (!myUsername || myUsername.length > 20) {
        alert("Enter a username between 1 and 20 characters.");
        return;
    }

    socket = new WebSocket(
        `${SERVER_URL}?username=${encodeURIComponent(myUsername)}`
    );

    joinBtn.disabled = true;
    connectionStatus.textContent = "Connecting...";

    socket.onopen = () => {
        connectionStatus.textContent = "Connected";
        connectionStatus.style.color = "#70e090";
        login.style.display = "none";
        chat.style.display = "grid";
        joinBtn.disabled = true;
        messageInput.focus();
    };
 
    socket.onmessage = event => {
        const data = JSON.parse(event.data);

        if (data.type === "joined") {
            addMessage(`Welcome, ${data.username}!`, "system");
        } else if (data.type === "system") {
            addMessage(data.text, "system");
        } else if (data.type === "users") {
            updateUsers(data.users);
        } else if (data.type === "group" || data.type === "private") {
            const label = data.type === "private" ? "[Private] " : "";
            addMessage(`${label}${data.time} | ${data.username}: ${data.text}`);
        } else if (data.type === "error") {
            addMessage(data.text, "system");
            alert(data.text);
        }
    };

    socket.onerror = () => {
        connectionStatus.textContent = "Connection error";
        joinBtn.disabled = false;
    };

    socket.onclose = () => {
        connectionStatus.textContent = "Disconnected";
        connectionStatus.style.color = "#ff7777";
        joinBtn.disabled = false;
    };
}

function sendMessage() {
    const text = messageInput.value.trim();

    if (!text || !socket || socket.readyState !== WebSocket.OPEN) {
        return;
    }

    const to = recipient.value;

    socket.send(JSON.stringify({
        type: to ? "private" : "group",
        text: text,
        to: to
    }));

    messageInput.value = "";
    messageInput.focus();
}

joinBtn.addEventListener("click", joinChat);
sendBtn.addEventListener("click", sendMessage);

usernameInput.addEventListener("keydown", event => {
    if (event.key === "Enter") joinChat();
});

messageInput.addEventListener("keydown", event => {
    if (event.key === "Enter") sendMessage();
});
