import { LightningElement, track, wire } from 'lwc';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import { refreshApex } from '@salesforce/apex';
import getOpenCases from '@salesforce/apex/AICaseDashboardController.getOpenCases';
import generateAISummary from '@salesforce/apex/AICaseDashboardController.generateAISummary';

export default class AiCaseDashboard extends LightningElement {
    @track cases = [];
    @track selectedCase = null;
    @track aiResult = null;
    @track isLoading = false;
    @track isGenerating = false;
    @track error = null;
    _wiredCasesResult;

    @wire(getOpenCases)
    wiredCases(result) {
        this._wiredCasesResult = result;
        this.isLoading = true;
        if (result.data) {
            this.cases = result.data;
            this.error = null;
            this.isLoading = false;
        } else if (result.error) {
            this.error = result.error.body?.message || 'Unable to load cases.';
            this.cases = [];
            this.isLoading = false;
        }
    }

    get totalCases() {
        return this.cases.length;
    }

    get highPriorityCases() {
        return this.cases.filter((caseRecord) => caseRecord.Priority === 'High').length;
    }

    get todayCases() {
        const today = new Date();
        return this.cases.filter((caseRecord) => {
            const createdDate = new Date(caseRecord.CreatedDate);
            return (
                createdDate.getFullYear() === today.getFullYear() &&
                createdDate.getMonth() === today.getMonth() &&
                createdDate.getDate() === today.getDate()
            );
        }).length;
    }

    get hasSelectedCase() {
        return this.selectedCase !== null;
    }

    get hasAIResult() {
        return this.aiResult !== null;
    }

    get sentimentClass() {
        if (!this.aiResult || !this.aiResult.sentiment) {
            return 'sentiment-pill sentiment-neutral';
        }
        const sentiment = this.aiResult.sentiment.toLowerCase();
        if (sentiment === 'frustrated') {
            return 'sentiment-pill sentiment-frustrated';
        }
        if (sentiment === 'satisfied') {
            return 'sentiment-pill sentiment-satisfied';
        }
        return 'sentiment-pill sentiment-neutral';
    }

    get selectedPriorityBadgeClass() {
        if (!this.selectedCase) {
            return 'badge badge-status';
        }
        return this.getPriorityBadgeClass(this.selectedCase.Priority);
    }

    get caseList() {
        return this.cases.map((caseRecord) => ({
            ...caseRecord,
            cardClass: this.selectedCase?.Id === caseRecord.Id ? 'case-card active' : 'case-card',
            priorityBadgeClass: this.getPriorityBadgeClass(caseRecord.Priority),
            contactDisplayName: caseRecord.Contact?.Name || 'No contact',
            relativeTime: this.formatRelativeTime(caseRecord.CreatedDate)
        }));
    }

    getPriorityBadgeClass(priority) {
        if (priority === 'High') {
            return 'badge badge-high';
        }
        if (priority === 'Medium') {
            return 'badge badge-medium';
        }
        return 'badge badge-low';
    }

    handleCaseSelect(event) {
        const caseId = event.currentTarget.dataset.caseId;
        this.selectedCase = this.cases.find((caseRecord) => caseRecord.Id === caseId) || null;
        this.aiResult = null;
        this.error = null;
    }

    async handleGenerateSummary() {
        if (!this.selectedCase) {
            return;
        }

        this.isGenerating = true;
        this.error = null;
        this.aiResult = null;

        try {
            const response = await generateAISummary({ caseId: this.selectedCase.Id });
            if (response && response.startsWith('Error:')) {
                this.error = response;
            } else {
                this.aiResult = this.parseAIResponse(response);
            }
        } catch (err) {
            this.error = err.body?.message || 'Failed to generate AI summary.';
        } finally {
            this.isGenerating = false;
        }
    }

    parseAIResponse(text) {
        if (!text) {
            return {
                summary: '',
                sentiment: 'Neutral',
                priorityAssessment: '',
                suggestedReply: '',
                nextBestAction: ''
            };
        }

        const sections = {
            summary: '',
            sentiment: 'Neutral',
            priorityAssessment: '',
            suggestedReply: '',
            nextBestAction: ''
        };

        const summaryMatch = text.match(/SUMMARY:\s*([\s\S]*?)(?=\nSENTIMENT:|$)/i);
        const sentimentMatch = text.match(/SENTIMENT:\s*([\s\S]*?)(?=\nPRIORITY ASSESSMENT:|$)/i);
        const priorityMatch = text.match(/PRIORITY ASSESSMENT:\s*([\s\S]*?)(?=\nSUGGESTED REPLY:|$)/i);
        const replyMatch = text.match(/SUGGESTED REPLY:\s*([\s\S]*?)(?=\nNEXT BEST ACTION:|$)/i);
        const actionMatch = text.match(/NEXT BEST ACTION:\s*([\s\S]*?)$/i);

        sections.summary = summaryMatch ? summaryMatch[1].trim() : '';
        sections.sentiment = sentimentMatch ? sentimentMatch[1].trim() : 'Neutral';
        sections.priorityAssessment = priorityMatch ? priorityMatch[1].trim() : '';
        sections.suggestedReply = replyMatch ? replyMatch[1].trim() : '';
        sections.nextBestAction = actionMatch ? actionMatch[1].trim() : '';

        return sections;
    }

    async handleCopyReply() {
        if (!this.aiResult?.suggestedReply) {
            return;
        }

        try {
            await navigator.clipboard.writeText(this.aiResult.suggestedReply);
            this.dispatchEvent(
                new ShowToastEvent({
                    title: 'Success',
                    message: 'Copied!',
                    variant: 'success'
                })
            );
        } catch {
            this.dispatchEvent(
                new ShowToastEvent({
                    title: 'Error',
                    message: 'Unable to copy reply.',
                    variant: 'error'
                })
            );
        }
    }

    handleRefresh() {
        this.selectedCase = null;
        this.aiResult = null;
        this.error = null;
        if (this._wiredCasesResult) {
            refreshApex(this._wiredCasesResult);
        }
    }

    formatRelativeTime(dateString) {
        if (!dateString) {
            return '';
        }

        const created = new Date(dateString);
        const now = new Date();
        const diffMs = now.getTime() - created.getTime();
        const diffMinutes = Math.floor(diffMs / (1000 * 60));
        const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

        if (diffMinutes < 1) {
            return 'Just now';
        }
        if (diffMinutes < 60) {
            return `${diffMinutes} minute${diffMinutes === 1 ? '' : 's'} ago`;
        }
        if (diffHours < 24) {
            return `${diffHours} hour${diffHours === 1 ? '' : 's'} ago`;
        }
        return `${diffDays} day${diffDays === 1 ? '' : 's'} ago`;
    }
}
