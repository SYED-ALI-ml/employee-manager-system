# Free Cluely - Employee Activity Monitor

A comprehensive desktop application for employee activity monitoring and productivity tracking. Originally based on the "Free Cluely" AI assistant overlay, this version has been enhanced with robust monitoring capabilities for workplace productivity analysis.

## 🎯 Key Features

### 📸 Automated Screenshot Capture
- **Automatic Screenshots**: Captures desktop screenshots every 15 minutes
- **Organized Storage**: Screenshots saved with timestamps in dated directories
- **Smart Cleanup**: Automatically removes screenshots older than 30 days

### 🕒 Application & Browser Activity Tracking
- **Real-time Monitoring**: Tracks active applications and window titles every 2 minutes
- **Browser URL Tracking**: Monitors visited websites in Chrome, Safari, Firefox, and Edge
- **Detailed Logging**: Activity logs stored in structured JSON format with timestamps

### 🔔 Periodic Status Notifications
- **Employee Prompts**: Notification every 1.5 hours asking "What are you currently working on?"
- **Flexible Input**: Text input dialog for status updates
- **Status Logging**: All responses saved with timestamps for productivity analysis

### 📊 Comprehensive Reporting
- **Daily Reports**: Automatic generation of detailed activity summaries
- **Application Usage**: Time spent per application with visual breakdowns
- **Browser Analytics**: Most visited domains and browsing patterns
- **Productivity Metrics**: Response rates, active time, and insights
- **Multiple Formats**: Reports available in both JSON and human-readable text

### 🚀 Background Operation
- **Auto-startup**: Automatically starts with system boot
- **Invisible Operation**: Runs transparently in the background
- **Global Shortcuts**: System-wide keyboard controls
- **Resource Efficient**: Minimal CPU and memory usage

## 🚀 Installation & Setup

### Prerequisites
- **Node.js** (v16 or higher)
- **Git** for cloning the repository
- **Gemini API Key** from [Google AI Studio](https://makersuite.google.com/app/apikey)

### Installation Steps

1. **Clone the Repository**:
```bash
git clone [repository-url]
cd free-cluely
```

2. **Install Dependencies**:
```bash
npm install
```

3. **Environment Configuration**:
   - Create `.env` file in the root directory
   - Add your Gemini API key:
   ```env
   GEMINI_API_KEY=your_api_key_here
   ```

### 🖥️ Running the Application

#### Development Mode (Testing)
```bash
# Terminal 1: Start the React development server
npm run dev -- --port 5180

# Terminal 2: Start Electron in development mode
NODE_ENV=development npm run electron:dev
```

#### Production Mode (Deployment)
```bash
# Build the application
npm run build

# The built app will be in the 'release' folder
```

#### Background Monitoring Mode
```bash
# Start in hidden background mode
npm start -- --hidden
```

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Cmd/Ctrl + B` | Toggle window visibility |
| `Cmd/Ctrl + H` | Take manual screenshot |
| `Cmd/Ctrl + Enter` | Process screenshots with AI |
| `Cmd/Ctrl + R` | Reset and clear all data |
| `Cmd/Ctrl + Arrow Keys` | Move window position |

## 🖥️ User Interface

### Main Views

1. **Queue View**: Manage manual screenshots and AI processing
2. **Solutions View**: Display AI-generated responses and analysis
3. **Monitor Dashboard**: Real-time monitoring status and activity overview

### Monitor Dashboard Features

- **Live Status**: Current monitoring state (Active/Inactive)
- **Today's Summary**: Activity count, screenshots, status updates
- **Quick Actions**: Start/stop monitoring, generate reports, cleanup data
- **Status Input**: Manual status entry with timestamp logging

## 📋 Monitoring Configuration

### Automated Screenshot Settings
- **Frequency**: Every 15 minutes (configurable)
- **Storage**: `~/userData/automated_screenshots/YYYY-MM-DD/`
- **Retention**: 30 days (automatic cleanup)

### Activity Tracking Settings
- **Frequency**: Every 2 minutes
- **Data Captured**: Application names, window titles, browser URLs
- **Storage**: `~/userData/activity_logs/activity_YYYY-MM-DD.json`

### Status Notification Settings
- **Frequency**: Every 90 minutes (1.5 hours)
- **Prompt**: "Please enter what you're currently working on"
- **Storage**: `~/userData/status_logs/YYYY-MM-DD.json`

## 📊 Report Generation

### Daily Reports Include:
- **Application Usage**: Time spent per application (in minutes)
- **Browser Activity**: Most visited domains and time spent
- **Screenshot Count**: Total automated screenshots captured
- **Status Updates**: User responses vs automatic entries
- **Productivity Metrics**: Active time, response rates, insights

### Report Formats:
- **JSON**: Machine-readable format for further analysis
- **Text**: Human-readable summary with recommendations

### Sample Report Output:
```
==============================================
DAILY ACTIVITY REPORT - 2024-01-15
Generated: 1/15/2024, 6:00:00 PM
==============================================

📊 SUMMARY
------------------------------
Total Active Time: 480 minutes
Screenshots Captured: 32
Status Updates: 8 (6 user, 2 automatic)
Status Response Rate: 75%

💻 APPLICATION USAGE
------------------------------
  Visual Studio Code: 4h 20m
  Chrome: 2h 15m
  Slack: 45m
  Terminal: 30m
```

## 🔒 Privacy & Security

### Data Storage
- **Local Only**: All data stored locally on the user's machine
- **No Cloud Sync**: No data transmitted to external servers
- **Encrypted**: Sensitive data can be encrypted at rest (optional)

### Data Access
- **User Control**: Users can view, export, or delete their data
- **Transparent Logging**: All monitoring activities are logged
- **Configurable**: Monitoring features can be enabled/disabled

## 🖱️ Auto-Startup Configuration

The application automatically configures itself to start with the system:

### macOS
- Uses Login Items for seamless startup
- Starts hidden in the background
- Accessible via dock when needed

### Windows
- Registers in Windows startup registry
- Runs minimized to system tray
- Accessible via taskbar notification area

### Linux
- Creates `.desktop` file in autostart directory
- Starts as background service
- Accessible via application menu

## ⚠️ Important Notes

### System Requirements
- **RAM**: Minimum 4GB (8GB recommended)
- **Storage**: 1GB free space for logs and screenshots
- **Permissions**: Screen recording and accessibility permissions required

### Performance Optimization
- **Efficient Capture**: Screenshots use minimal system resources
- **Smart Cleanup**: Automatic removal of old data prevents storage bloat
- **Background Processing**: Low-priority threads prevent UI lag

### Troubleshooting

**Application won't start:**
```bash
# Check port availability
lsof -i :5180
# Kill conflicting processes
kill [PID]
```

**Missing permissions (macOS):**
1. Go to System Preferences > Security & Privacy
2. Enable Screen Recording for the application
3. Enable Accessibility permissions

**High resource usage:**
1. Check monitoring intervals in settings
2. Reduce screenshot frequency if needed
3. Clean up old data using the cleanup function

## 🔧 Development & Customization

### File Structure
```
electron/
├── ActivityMonitor.ts       # Application/browser tracking
├── ScreenshotHelper.ts      # Automated screenshot capture
├── StatusNotificationHelper.ts # Periodic status prompts
├── ReportGenerator.ts       # Daily report generation
├── StartupHelper.ts         # Auto-startup configuration
└── main.ts                  # Main application logic

src/
├── _pages/
│   ├── Queue.tsx           # Screenshot management
│   ├── Solutions.tsx       # AI responses
│   └── Monitor.tsx         # Monitoring dashboard
└── components/             # Reusable UI components
```

### Customization Options
- **Monitoring Intervals**: Adjust frequency in configuration files
- **Data Retention**: Modify cleanup schedules
- **Report Templates**: Customize report formats
- **UI Themes**: Modify styling and layouts

## 📄 License & Legal

### Usage Guidelines
- **Workplace Compliance**: Ensure compliance with local employment laws
- **Employee Consent**: Obtain proper consent before monitoring
- **Data Protection**: Follow GDPR/privacy regulations as applicable

### Ethical Use
This software is designed for legitimate productivity monitoring with proper employee consent and transparency. Users are responsible for ensuring compliance with applicable laws and regulations.

## 🤝 Contribution

This project is open for community contributions:
- **Bug Reports**: Submit issues with detailed reproduction steps
- **Feature Requests**: Propose new monitoring capabilities
- **Pull Requests**: Code improvements and new features welcome
- **Documentation**: Help improve guides and examples

## 📞 Support

For technical support and questions:
- Check the troubleshooting section above
- Review configuration options
- Submit issues with logs and system information

If you are looking to integrate this for your company, i can work with you to create custom solution. Reach out on [twitter](https://x.com/prathitjoshi_)
