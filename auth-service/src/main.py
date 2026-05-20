from flask import Flask, jsonify

app = Flask(__name__)


@app.route('/health')
def health():
    return jsonify({'status': 'ok'})


@app.route('/auth')
def auth_index():
    return jsonify({'message': 'auth service'})


if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5003)
