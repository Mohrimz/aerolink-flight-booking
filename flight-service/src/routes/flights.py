from flask import Blueprint, jsonify

bp = Blueprint('flights', __name__)


@bp.route('/')
def list_flights():
    return jsonify([])
