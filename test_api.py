#!/usr/bin/env python3
"""
TechyBoy API Gateway - Python Test Script

Usage:
    python test_api.py YOUR_API_KEY [BASE_URL]

Example:
    python test_api.py TB_live_8f3b19c2... http://localhost:3000
"""

import sys
import json
import time
import urllib.request
import urllib.error

API_KEY = sys.argv[1] if len(sys.argv) > 1 else "YOUR_API_KEY_HERE"
BASE_URL = (sys.argv[2] if len(sys.argv) > 2 else "http://localhost:3000").rstrip("/")

if API_KEY == "YOUR_API_KEY_HERE":
    print("\n❌ Error: Please provide an API key.")
    print("Usage: python test_api.py <TB_live_YOUR_API_KEY> [http://localhost:3000]\n")
    sys.exit(1)

def test_endpoint(name, path, method="GET", payload=None):
    url = f"{BASE_URL}{path}"
    print(f"\n--------------------------------------------------")
    print(f"🔍 Testing: {name}")
    print(f"{method} {url}")

    headers = {
        "X-API-Key": API_KEY,
        "Content-Type": "application/json",
        "User-Agent": "TechyBoy-Python-Tester/1.0"
    }

    data_bytes = None
    if payload:
        data_bytes = json.dumps(payload).encode("utf-8")

    req = urllib.request.Request(url, data=data_bytes, headers=headers, method=method)

    start_time = time.time()
    try:
        with urllib.request.urlopen(req) as resp:
            latency_ms = int((time.time() - start_time) * 1000)
            status_code = resp.getcode()
            body_text = resp.read().decode("utf-8")
            
            print(f"Status: \033[32m{status_code} OK\033[0m ({latency_ms}ms)")
            
            # Extract headers
            quota_limit = resp.headers.get("X-API-Quota-Limit")
            quota_used = resp.headers.get("X-API-Quota-Used")
            quota_remaining = resp.headers.get("X-API-Quota-Remaining")

            if quota_remaining is not None:
                print(f"Quota Status: Used {quota_used}/{quota_limit} ({quota_remaining} remaining)")

            try:
                parsed_json = json.loads(body_text)
                print("\nResponse Data:")
                print(json.dumps(parsed_json, indent=2))
            except json.JSONDecodeError:
                print(f"Raw Response: {body_text}")

    except urllib.error.HTTPError as e:
        latency_ms = int((time.time() - start_time) * 1000)
        body_text = e.read().decode("utf-8")
        print(f"Status: \033[31m{e.code} {e.reason}\033[0m ({latency_ms}ms)")
        try:
            parsed_json = json.loads(body_text)
            print("\nError Response Data:")
            print(json.dumps(parsed_json, indent=2))
        except json.JSONDecodeError:
            print(f"Raw Error Response: {body_text}")

    except urllib.error.URLError as e:
        print(f"❌ Network/Connection Error: {e.reason}")

def main():
    print("==================================================")
    print("🚀 TechyBoy API Python Tester")
    print(f"Target Base URL: {BASE_URL}")
    masked = API_KEY[:12] + "..." + API_KEY[-4:] if len(API_KEY) > 16 else API_KEY
    print(f"API Key: {masked}")
    print("==================================================")

    # 1. Health
    test_endpoint("1. Platform Health Check (Public)", "/api/health", "GET")

    # 2. Auth Test
    test_endpoint("2. Gateway Auth Verification", "/api/v1/test/auth", "GET")

    # 3. Website Overview
    test_endpoint("3. Bound Website Overview", "/api/v1/website", "GET")

    # 4. Pages List
    test_endpoint("4. Crawled Pages List", "/api/v1/pages", "GET")

    # 5. Q&A Ask AI
    test_endpoint(
        "5. AI Q&A Grounded Query",
        "/api/v1/ask",
        "POST",
        payload={"question": "What is the main topic and purpose of this website?"}
    )

    print("\n==================================================")
    print("✅ Python API Test Suite Completed.")
    print("==================================================")

if __name__ == "__main__":
    main()
