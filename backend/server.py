
import json
from datetime import datetime

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="Real-Time Chat API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

clients = {}

def get_time():
    return datetime.now().strftime("%I:%M %p")

async def send_message(websocket, data):
    await websocket.send_json(data)

async def broadcast(data):
    disconnected = []

    for username, websocket in list(clients.items()):
        try:
            await send_message(websocket, data)
        except Exception:
            disconnected.append((username, websocket))

    for username, websocket in disconnected:
        if clients.get(username) is websocket:
            del clients[username]

async def send_users():
    await broadcast({
        "type": "users",
        "users": list(clients.keys())
    })

@app.websocket("/ws")
async def chat_endpoint(websocket: WebSocket):

    username = websocket.query_params.get("username", "").strip()

    if not username or len(username) > 20:
        await websocket.close(code=1008)
        return

    await websocket.accept()

    if username in clients:
        await send_message(websocket, {
            "type": "error",
            "text": "Username already taken."
        })
        await websocket.close()
        return

    clients[username] = websocket

    await send_message(websocket, {
        "type": "joined",
        "username": username
    })

    await broadcast({
        "type": "system",
        "text": f"{username} joined the chat."
    })

    await send_users()

    print(f"{username} joined")

    try:
        while True:

            data = await websocket.receive_json()

            if not isinstance(data, dict):
                continue

            msg_type = data.get("type")
            text = data.get("text", "")

            if msg_type not in ("group", "private"):
                continue

            if not isinstance(text, str):
                continue

            text = text.strip()

            if not text or len(text) > 1000:
                continue

            timestamp = get_time()

            if msg_type == "group":

                await broadcast({
                    "type": "group",
                    "username": username,
                    "text": text,
                    "time": timestamp
                })

            else:

                recipient = data.get("to")

                target = clients.get(recipient)

                if target is None:
                    await send_message(websocket, {
                        "type": "error",
                        "text": "User is not online."
                    })
                    continue

                private_data = {
                    "type": "private",
                    "username": username,
                    "text": text,
                    "time": timestamp
                }

                await send_message(target, private_data)
                await send_message(websocket, private_data)

    except WebSocketDisconnect:
        pass

    except Exception as error:
        print(f"Connection error for {username}: {error}")

    finally:

        if clients.get(username) is websocket:

            del clients[username]

            await broadcast({
                "type": "system",
                "text": f"{username} left the chat."
            })

            await send_users()

            print(f"{username} disconnected")