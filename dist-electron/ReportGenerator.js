"use strict";
/**
 * ReportGenerator - Generates comprehensive daily activity reports
 * Combines screenshot paths, activity logs, and status updates
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReportGenerator = void 0;
const electron_1 = require("electron");
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
class ReportGenerator {
    reportsDir;
    activityMonitor;
    screenshotHelper;
    statusHelper;
    constructor(activityMonitor, screenshotHelper, statusHelper) {
        this.reportsDir = path_1.default.join(electron_1.app.getPath("userData"), "daily_reports");
        this.activityMonitor = activityMonitor;
        this.screenshotHelper = screenshotHelper;
        this.statusHelper = statusHelper;
        this.ensureDirectoryExists(this.reportsDir);
    }
    /**
     * Generate daily report for today
     */
    async generateTodaysReport(options = {}) {
        const today = new Date().toISOString().split('T')[0];
        return this.generateDailyReport(today, options);
    }
    /**
     * Generate daily report for specific date
     */
    async generateDailyReport(date, options = {}) {
        try {
            console.log(`Generating daily report for ${date}...`);
            // Gather all data
            const activityLogs = await this.activityMonitor.getActivityForDate(date);
            const screenshots = await this.screenshotHelper.getAutomatedScreenshotsForDate(date);
            const statusEntries = await this.statusHelper.getStatusForDate(date);
            // Calculate summaries
            const applicationSummary = await this.activityMonitor.getApplicationSummary(activityLogs);
            const browserSummary = await this.activityMonitor.getBrowserSummary(activityLogs);
            // Calculate productivity metrics
            const productivityMetrics = this.calculateProductivityMetrics(activityLogs, statusEntries, applicationSummary, browserSummary);
            // Create report object
            const report = {
                date,
                generatedAt: new Date().toISOString(),
                summary: {
                    totalApplicationTime: applicationSummary,
                    browserActivity: browserSummary,
                    screenshotCount: screenshots.length,
                    statusUpdates: {
                        total: statusEntries.length,
                        userProvided: statusEntries.filter(entry => entry.userInput).length,
                        automatic: statusEntries.filter(entry => !entry.userInput).length
                    }
                },
                details: {
                    screenshots: options.includeScreenshots ? screenshots : [],
                    activityLogs: options.includeDetailedLogs ? activityLogs : [],
                    statusEntries
                },
                productivityMetrics
            };
            // Save report
            await this.saveReport(report, options);
            console.log(`Daily report generated for ${date}`);
            return report;
        }
        catch (error) {
            console.error(`Error generating daily report for ${date}:`, error);
            throw error;
        }
    }
    /**
     * Calculate productivity metrics
     */
    calculateProductivityMetrics(activityLogs, statusEntries, applicationSummary, browserSummary) {
        // Calculate active time (total logged activity time)
        const activeTime = Object.values(applicationSummary).reduce((sum, time) => sum + time, 0);
        // Find most used application
        const mostUsedApplication = Object.entries(applicationSummary)
            .sort(([, a], [, b]) => b - a)[0]?.[0] || "No activity recorded";
        // Find most visited domain
        const mostVisitedDomain = Object.entries(browserSummary)
            .sort(([, a], [, b]) => b - a)[0]?.[0];
        // Calculate status response rate
        const totalStatusRequests = statusEntries.length;
        const userResponses = statusEntries.filter(entry => entry.userInput).length;
        const statusResponseRate = totalStatusRequests > 0
            ? Math.round((userResponses / totalStatusRequests) * 100)
            : 0;
        return {
            activeTime,
            mostUsedApplication,
            mostVisitedDomain,
            statusResponseRate
        };
    }
    /**
     * Save report in specified format(s)
     */
    async saveReport(report, options) {
        const format = options.format || 'both';
        const baseFilename = `daily_report_${report.date}`;
        try {
            if (format === 'json' || format === 'both') {
                const jsonPath = path_1.default.join(this.reportsDir, `${baseFilename}.json`);
                await fs_1.default.promises.writeFile(jsonPath, JSON.stringify(report, null, 2));
            }
            if (format === 'txt' || format === 'both') {
                const textPath = path_1.default.join(this.reportsDir, `${baseFilename}.txt`);
                const textReport = this.formatTextReport(report);
                await fs_1.default.promises.writeFile(textPath, textReport);
            }
        }
        catch (error) {
            console.error("Error saving report:", error);
            throw error;
        }
    }
    /**
     * Format report as human-readable text
     */
    formatTextReport(report) {
        const lines = [];
        lines.push("=".repeat(60));
        lines.push(`DAILY ACTIVITY REPORT - ${report.date}`);
        lines.push(`Generated: ${new Date(report.generatedAt).toLocaleString()}`);
        lines.push("=".repeat(60));
        lines.push("");
        // Summary section
        lines.push("📊 SUMMARY");
        lines.push("-".repeat(30));
        lines.push(`Total Active Time: ${report.productivityMetrics.activeTime} minutes`);
        lines.push(`Screenshots Captured: ${report.summary.screenshotCount}`);
        lines.push(`Status Updates: ${report.summary.statusUpdates.total} (${report.summary.statusUpdates.userProvided} user, ${report.summary.statusUpdates.automatic} automatic)`);
        lines.push(`Status Response Rate: ${report.productivityMetrics.statusResponseRate}%`);
        lines.push("");
        // Application usage
        lines.push("💻 APPLICATION USAGE");
        lines.push("-".repeat(30));
        const sortedApps = Object.entries(report.summary.totalApplicationTime)
            .sort(([, a], [, b]) => b - a)
            .slice(0, 10); // Top 10 applications
        if (sortedApps.length > 0) {
            sortedApps.forEach(([app, minutes]) => {
                const hours = Math.floor(minutes / 60);
                const mins = minutes % 60;
                const timeStr = hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
                lines.push(`  ${app}: ${timeStr}`);
            });
        }
        else {
            lines.push("  No application activity recorded");
        }
        lines.push("");
        // Browser activity
        if (Object.keys(report.summary.browserActivity).length > 0) {
            lines.push("🌐 BROWSER ACTIVITY");
            lines.push("-".repeat(30));
            const sortedDomains = Object.entries(report.summary.browserActivity)
                .sort(([, a], [, b]) => b - a)
                .slice(0, 10); // Top 10 domains
            sortedDomains.forEach(([domain, minutes]) => {
                const hours = Math.floor(minutes / 60);
                const mins = minutes % 60;
                const timeStr = hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
                lines.push(`  ${domain}: ${timeStr}`);
            });
            lines.push("");
        }
        // Status updates
        if (report.details.statusEntries.length > 0) {
            lines.push("✍️ STATUS UPDATES");
            lines.push("-".repeat(30));
            report.details.statusEntries.forEach(entry => {
                const time = new Date(entry.timestamp).toLocaleTimeString();
                const type = entry.userInput ? "USER" : "AUTO";
                lines.push(`  [${time}] ${type}: ${entry.status}`);
            });
            lines.push("");
        }
        // Screenshots
        if (report.details.screenshots.length > 0) {
            lines.push("📸 SCREENSHOTS");
            lines.push("-".repeat(30));
            lines.push(`Total screenshots: ${report.details.screenshots.length}`);
            if (report.details.screenshots.length > 0) {
                lines.push("Screenshot files:");
                report.details.screenshots.forEach(screenshot => {
                    const filename = path_1.default.basename(screenshot);
                    lines.push(`  ${filename}`);
                });
            }
            lines.push("");
        }
        // Productivity insights
        lines.push("🎯 PRODUCTIVITY INSIGHTS");
        lines.push("-".repeat(30));
        lines.push(`Most Used Application: ${report.productivityMetrics.mostUsedApplication}`);
        if (report.productivityMetrics.mostVisitedDomain) {
            lines.push(`Most Visited Domain: ${report.productivityMetrics.mostVisitedDomain}`);
        }
        // Generate recommendations
        const recommendations = this.generateRecommendations(report);
        if (recommendations.length > 0) {
            lines.push("");
            lines.push("💡 RECOMMENDATIONS");
            lines.push("-".repeat(30));
            recommendations.forEach(rec => {
                lines.push(`  • ${rec}`);
            });
        }
        lines.push("");
        lines.push("=".repeat(60));
        lines.push("End of Report");
        lines.push("=".repeat(60));
        return lines.join("\n");
    }
    /**
     * Generate productivity recommendations based on report data
     */
    generateRecommendations(report) {
        const recommendations = [];
        // Status response rate recommendations
        if (report.productivityMetrics.statusResponseRate < 50) {
            recommendations.push("Consider improving responsiveness to status update requests");
        }
        // Activity level recommendations
        if (report.productivityMetrics.activeTime < 240) { // Less than 4 hours
            recommendations.push("Low activity detected - consider if this reflects actual work patterns");
        }
        // Browser usage recommendations
        const totalBrowserTime = Object.values(report.summary.browserActivity).reduce((sum, time) => sum + time, 0);
        const totalTime = report.productivityMetrics.activeTime;
        if (totalTime > 0 && (totalBrowserTime / totalTime) > 0.7) {
            recommendations.push("High browser usage detected - consider if this aligns with work requirements");
        }
        // Screenshot frequency recommendations
        const expectedScreenshots = Math.floor(24 * 60 / 15); // Every 15 minutes for 24 hours
        if (report.summary.screenshotCount < expectedScreenshots * 0.3) { // Less than 30% of expected
            recommendations.push("Low screenshot count - verify automated capture is working correctly");
        }
        return recommendations;
    }
    /**
     * Generate weekly summary report
     */
    async generateWeeklySummary(startDate) {
        try {
            const start = new Date(startDate);
            const dailyReports = [];
            // Generate reports for 7 days
            for (let i = 0; i < 7; i++) {
                const currentDate = new Date(start);
                currentDate.setDate(start.getDate() + i);
                const dateStr = currentDate.toISOString().split('T')[0];
                try {
                    const report = await this.generateDailyReport(dateStr, { includeDetailedLogs: false });
                    dailyReports.push(report);
                }
                catch (error) {
                    console.warn(`Could not generate report for ${dateStr}:`, error);
                }
            }
            const weekEnd = new Date(start);
            weekEnd.setDate(start.getDate() + 6);
            const totalActiveTime = dailyReports.reduce((sum, report) => sum + report.productivityMetrics.activeTime, 0);
            const weeklyInsights = this.generateWeeklyInsights(dailyReports);
            return {
                weekStart: startDate,
                weekEnd: weekEnd.toISOString().split('T')[0],
                totalActiveTime,
                dailyReports,
                weeklyInsights
            };
        }
        catch (error) {
            console.error("Error generating weekly summary:", error);
            throw error;
        }
    }
    /**
     * Generate insights for weekly data
     */
    generateWeeklyInsights(dailyReports) {
        const insights = [];
        if (dailyReports.length === 0) {
            insights.push("No data available for analysis");
            return insights;
        }
        // Calculate averages
        const avgActiveTime = dailyReports.reduce((sum, report) => sum + report.productivityMetrics.activeTime, 0) / dailyReports.length;
        const avgResponseRate = dailyReports.reduce((sum, report) => sum + report.productivityMetrics.statusResponseRate, 0) / dailyReports.length;
        insights.push(`Average daily active time: ${Math.round(avgActiveTime)} minutes`);
        insights.push(`Average status response rate: ${Math.round(avgResponseRate)}%`);
        // Find most consistent application usage
        const allApps = {};
        dailyReports.forEach(report => {
            Object.entries(report.summary.totalApplicationTime).forEach(([app, time]) => {
                if (!allApps[app])
                    allApps[app] = [];
                allApps[app].push(time);
            });
        });
        const mostConsistentApp = Object.entries(allApps)
            .map(([app, times]) => ({
            app,
            consistency: times.length / dailyReports.length,
            avgTime: times.reduce((sum, time) => sum + time, 0) / times.length
        }))
            .sort((a, b) => b.consistency - a.consistency)[0];
        if (mostConsistentApp) {
            insights.push(`Most consistently used application: ${mostConsistentApp.app} (${Math.round(mostConsistentApp.consistency * 100)}% of days)`);
        }
        return insights;
    }
    /**
     * Cleanup old reports (keep last 90 days)
     */
    async cleanupOldReports() {
        try {
            const files = await fs_1.default.promises.readdir(this.reportsDir);
            const cutoffDate = new Date();
            cutoffDate.setDate(cutoffDate.getDate() - 90);
            for (const file of files) {
                if (file.startsWith('daily_report_') && (file.endsWith('.json') || file.endsWith('.txt'))) {
                    const dateMatch = file.match(/daily_report_(\d{4}-\d{2}-\d{2})/);
                    if (dateMatch) {
                        const fileDate = new Date(dateMatch[1]);
                        if (fileDate < cutoffDate) {
                            await fs_1.default.promises.unlink(path_1.default.join(this.reportsDir, file));
                            console.log(`Cleaned up old report: ${file}`);
                        }
                    }
                }
            }
        }
        catch (error) {
            console.error("Error cleaning up old reports:", error);
        }
    }
    /**
     * Ensure directory exists
     */
    ensureDirectoryExists(dir) {
        if (!fs_1.default.existsSync(dir)) {
            fs_1.default.mkdirSync(dir, { recursive: true });
        }
    }
    /**
     * Get available report dates
     */
    async getAvailableReportDates() {
        try {
            const files = await fs_1.default.promises.readdir(this.reportsDir);
            const dates = files
                .filter(file => file.startsWith('daily_report_') && file.endsWith('.json'))
                .map(file => {
                const match = file.match(/daily_report_(\d{4}-\d{2}-\d{2})\.json/);
                return match ? match[1] : null;
            })
                .filter(date => date !== null)
                .sort();
            return dates;
        }
        catch (error) {
            console.error("Error getting available report dates:", error);
            return [];
        }
    }
}
exports.ReportGenerator = ReportGenerator;
//# sourceMappingURL=ReportGenerator.js.map