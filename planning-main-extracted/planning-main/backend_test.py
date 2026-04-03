import requests
import sys
import json
from datetime import datetime, timezone
import time

class HerUniverseAPITester:
    def __init__(self, base_url="https://cosmic-productivity.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []

    def log_test(self, name, success, details=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name} - PASSED")
        else:
            print(f"❌ {name} - FAILED: {details}")
        
        self.test_results.append({
            "test": name,
            "success": success,
            "details": details
        })

    def test_api_health(self):
        """Test basic API connectivity"""
        try:
            response = requests.get(f"{self.api_url}/", timeout=10)
            success = response.status_code == 200
            details = f"Status: {response.status_code}, Response: {response.text[:100]}"
            self.log_test("API Health Check", success, details)
            return success
        except Exception as e:
            self.log_test("API Health Check", False, str(e))
            return False

    def test_task_crud(self):
        """Test task CRUD operations"""
        # Create task
        task_data = {
            "title": "Test Task",
            "duration": 30,
            "priority": "medium",
            "deadline": "2024-12-31"
        }
        
        try:
            # CREATE
            response = requests.post(f"{self.api_url}/tasks", json=task_data, timeout=10)
            if response.status_code != 200:
                self.log_test("Task Creation", False, f"Status: {response.status_code}, Response: {response.text}")
                return None
            
            task = response.json()
            task_id = task.get('id')
            self.log_test("Task Creation", True, f"Created task with ID: {task_id}")
            
            # READ
            response = requests.get(f"{self.api_url}/tasks/{task_id}", timeout=10)
            success = response.status_code == 200
            self.log_test("Task Read", success, f"Status: {response.status_code}")
            
            # UPDATE
            update_data = {"status": "in_progress", "time_spent": 300}
            response = requests.patch(f"{self.api_url}/tasks/{task_id}", json=update_data, timeout=10)
            success = response.status_code == 200
            self.log_test("Task Update", success, f"Status: {response.status_code}")
            
            # LIST
            response = requests.get(f"{self.api_url}/tasks", timeout=10)
            success = response.status_code == 200 and len(response.json()) > 0
            self.log_test("Task List", success, f"Status: {response.status_code}, Count: {len(response.json()) if success else 0}")
            
            return task_id
            
        except Exception as e:
            self.log_test("Task CRUD", False, str(e))
            return None

    def test_analytics_endpoints(self):
        """Test analytics endpoints"""
        try:
            # Daily analytics
            response = requests.get(f"{self.api_url}/analytics/daily", timeout=10)
            success = response.status_code == 200
            self.log_test("Daily Analytics", success, f"Status: {response.status_code}")
            
            # Weekly analytics
            response = requests.get(f"{self.api_url}/analytics/weekly", timeout=10)
            success = response.status_code == 200
            self.log_test("Weekly Analytics", success, f"Status: {response.status_code}")
            
            # Monthly analytics
            response = requests.get(f"{self.api_url}/analytics/monthly", timeout=10)
            success = response.status_code == 200
            self.log_test("Monthly Analytics", success, f"Status: {response.status_code}")
            
        except Exception as e:
            self.log_test("Analytics Endpoints", False, str(e))

    def test_ai_endpoints(self):
        """Test AI assistant endpoints"""
        try:
            # AI Chat
            chat_data = {"message": "How can I be more productive today?"}
            response = requests.post(f"{self.api_url}/ai/chat", json=chat_data, timeout=30)
            success = response.status_code == 200
            if success:
                ai_response = response.json().get('response', '')
                details = f"AI responded with {len(ai_response)} characters"
            else:
                details = f"Status: {response.status_code}, Response: {response.text[:200]}"
            self.log_test("AI Chat", success, details)
            
            # AI Suggestions
            response = requests.get(f"{self.api_url}/ai/suggestions", timeout=30)
            success = response.status_code == 200
            if success:
                suggestions = response.json().get('suggestions', [])
                details = f"Got {len(suggestions)} suggestions"
            else:
                details = f"Status: {response.status_code}"
            self.log_test("AI Suggestions", success, details)
            
            # AI Motivation
            response = requests.get(f"{self.api_url}/ai/motivation", timeout=30)
            success = response.status_code == 200
            if success:
                message = response.json().get('message', '')
                details = f"Got motivation message: {message[:50]}..."
            else:
                details = f"Status: {response.status_code}"
            self.log_test("AI Motivation", success, details)
            
        except Exception as e:
            self.log_test("AI Endpoints", False, str(e))

    def test_memory_crud(self):
        """Test memory CRUD operations"""
        try:
            # Create memory - the frontend has a bug, but let's test the intended JSON format
            memory_data = {
                "text": "This is a test memory for the Her Universe app"
            }
            
            response = requests.post(f"{self.api_url}/memories", json=memory_data, timeout=10)
            success = response.status_code == 200
            if success:
                memory = response.json()
                memory_id = memory.get('id')
                details = f"Created memory with ID: {memory_id}"
            else:
                details = f"Status: {response.status_code}, Response: {response.text}"
            self.log_test("Memory Creation", success, details)
            
            # List memories
            response = requests.get(f"{self.api_url}/memories", timeout=10)
            success = response.status_code == 200
            if success:
                memories = response.json()
                details = f"Retrieved {len(memories)} memories"
            else:
                details = f"Status: {response.status_code}"
            self.log_test("Memory List", success, details)
            
            return memory_id if 'memory_id' in locals() else None
            
        except Exception as e:
            self.log_test("Memory CRUD", False, str(e))
            return None

    def test_mood_tracking(self):
        """Test mood tracking"""
        try:
            mood_data = {
                "mood": "happy",
                "notes": "Feeling productive today!"
            }
            
            response = requests.post(f"{self.api_url}/mood", json=mood_data, timeout=10)
            success = response.status_code == 200
            details = f"Status: {response.status_code}"
            self.log_test("Mood Entry Creation", success, details)
            
            # Get mood entries
            response = requests.get(f"{self.api_url}/mood", timeout=10)
            success = response.status_code == 200
            if success:
                moods = response.json()
                details = f"Retrieved {len(moods)} mood entries"
            else:
                details = f"Status: {response.status_code}"
            self.log_test("Mood Entry List", success, details)
            
        except Exception as e:
            self.log_test("Mood Tracking", False, str(e))

    def test_file_operations(self):
        """Test file upload/download operations"""
        try:
            # Test file list (should work even without files)
            response = requests.get(f"{self.api_url}/files", timeout=10)
            success = response.status_code == 200
            if success:
                files = response.json()
                details = f"Retrieved {len(files)} files"
            else:
                details = f"Status: {response.status_code}"
            self.log_test("File List", success, details)
            
            # Note: File upload test would require multipart/form-data
            # which is more complex to test without actual files
            
        except Exception as e:
            self.log_test("File Operations", False, str(e))

    def test_calendar_endpoints(self):
        """Test calendar endpoints"""
        try:
            # Calendar tasks
            start_date = "2024-01-01T00:00:00Z"
            end_date = "2024-12-31T23:59:59Z"
            response = requests.get(
                f"{self.api_url}/calendar/tasks?start_date={start_date}&end_date={end_date}", 
                timeout=10
            )
            success = response.status_code == 200
            if success:
                tasks = response.json()
                details = f"Retrieved {len(tasks)} calendar tasks"
            else:
                details = f"Status: {response.status_code}"
            self.log_test("Calendar Tasks", success, details)
            
        except Exception as e:
            self.log_test("Calendar Endpoints", False, str(e))

    def cleanup_test_data(self, task_id=None, memory_id=None):
        """Clean up test data"""
        try:
            if task_id:
                response = requests.delete(f"{self.api_url}/tasks/{task_id}", timeout=10)
                success = response.status_code == 200
                self.log_test("Task Cleanup", success, f"Status: {response.status_code}")
                
            if memory_id:
                response = requests.delete(f"{self.api_url}/memories/{memory_id}", timeout=10)
                success = response.status_code == 200
                self.log_test("Memory Cleanup", success, f"Status: {response.status_code}")
                
        except Exception as e:
            self.log_test("Cleanup", False, str(e))

    def run_all_tests(self):
        """Run all API tests"""
        print("🚀 Starting Her Universe API Tests...")
        print(f"Testing against: {self.base_url}")
        print("=" * 60)
        
        # Basic connectivity
        if not self.test_api_health():
            print("❌ API is not accessible. Stopping tests.")
            return False
        
        # Core functionality tests
        task_id = self.test_task_crud()
        memory_id = self.test_memory_crud()
        
        self.test_analytics_endpoints()
        self.test_mood_tracking()
        self.test_file_operations()
        self.test_calendar_endpoints()
        
        # AI tests (may take longer)
        print("\n🤖 Testing AI endpoints (may take 10-30 seconds)...")
        self.test_ai_endpoints()
        
        # Cleanup
        print("\n🧹 Cleaning up test data...")
        self.cleanup_test_data(task_id, memory_id)
        
        # Results
        print("\n" + "=" * 60)
        print(f"📊 Test Results: {self.tests_passed}/{self.tests_run} tests passed")
        
        if self.tests_passed == self.tests_run:
            print("🎉 All tests passed!")
            return True
        else:
            print(f"⚠️  {self.tests_run - self.tests_passed} tests failed")
            return False

def main():
    tester = HerUniverseAPITester()
    success = tester.run_all_tests()
    
    # Save detailed results
    with open('/app/test_reports/backend_test_results.json', 'w') as f:
        json.dump({
            'timestamp': datetime.now().isoformat(),
            'total_tests': tester.tests_run,
            'passed_tests': tester.tests_passed,
            'success_rate': (tester.tests_passed / tester.tests_run * 100) if tester.tests_run > 0 else 0,
            'results': tester.test_results
        }, f, indent=2)
    
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())