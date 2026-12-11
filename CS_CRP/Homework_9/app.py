from flask import Flask, jsonify, redirect, send_from_directory
import os
import time
import requests

app = Flask(__name__, static_folder=None)
BASE = os.path.dirname(os.path.abspath(__file__))
TRIVIA_URL = "https://opentdb.com/api.php?amount=1&type=multiple"
_cache = {"expires": 0, "payload": None}

@app.get("/")
def home():
    return send_from_directory(os.path.join(BASE, "home"), "index.html")

@app.get("/home/<path:filename>")
def home_assets(filename):
    return send_from_directory(os.path.join(BASE, "home"), filename)

@app.get("/game")
def game():
    return redirect("/game/")

@app.get("/game/")
def game_page():
    return send_from_directory(os.path.join(BASE, "game"), "index.html")

@app.get("/game/<path:filename>")
def game_assets(filename):
    return send_from_directory(os.path.join(BASE, "game"), filename)

@app.get("/portfolio")
def portfolio():
    return redirect("/portfolio/")

@app.get("/portfolio/")
def portfolio_page():
    return send_from_directory(os.path.join(BASE, "portfolio"), "index.html")

@app.get("/portfolio/<path:filename>")
def portfolio_assets(filename):
    return send_from_directory(os.path.join(BASE, "portfolio"), filename)

@app.get("/api")
def api_page():
    return redirect("/api/")

@app.get("/api/")
def api_index():
    return send_from_directory(os.path.join(BASE, "api"), "index.html")

@app.get("/api/<path:filename>")
def api_assets(filename):
    if filename == "data":
        return trivia_data()
    return send_from_directory(os.path.join(BASE, "api"), filename)

@app.get("/api/data")
def trivia_data():
    now = time.time()
    if _cache["payload"] and now < _cache["expires"]:
        return jsonify(_cache["payload"])
    try:
        response = requests.get(TRIVIA_URL, timeout=12)
        response.raise_for_status()
        payload = response.json()
        if payload.get("response_code") != 0 or not payload.get("results"):
            return jsonify({"error": "The trivia service returned no questions. Please try again."}), 502
        _cache["payload"] = payload
        _cache["expires"] = now + 20
        return jsonify(payload)
    except requests.RequestException:
        return jsonify({"error": "Trivia service is temporarily unavailable."}), 502

@app.get("/embedded")
def embedded():
    return redirect("/embedded/")

@app.get("/embedded/")
def embedded_page():
    return send_from_directory(os.path.join(BASE, "embedded"), "index.html")

@app.get("/embedded/<path:filename>")
def embedded_assets(filename):
    return send_from_directory(os.path.join(BASE, "embedded"), filename)

@app.errorhandler(404)
def not_found(error):
    return """<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Lost in space</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#17152b;color:#fff2d8;font:18px system-ui;text-align:center}.box{padding:35px}h1{font-size:70px;color:#d7f36a;margin:0}a{color:#ff705d}</style></head><body><div class="box"><h1>404</h1><p>Looks like this page drifted out of orbit.</p><a href="/">Return to the home hub</a></div></body></html>""", 404

if __name__ == "__main__":
    port = int(os.environ.get("PORT", "5000"))
    app.run(host="0.0.0.0", port=port)
