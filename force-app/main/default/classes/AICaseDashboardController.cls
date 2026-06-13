public with sharing class AICaseDashboardController {
    @AuraEnabled(cacheable=true)
    public static List<Case> getOpenCases() {
        try {
            return [
                SELECT
                    Id,
                    CaseNumber,
                    Subject,
                    Description,
                    Status,
                    Priority,
                    CreatedDate,
                    Origin,
                    Contact.Name,
                    Account.Name
                FROM Case
                WHERE Status != 'Closed'
                WITH SECURITY_ENFORCED
                ORDER BY CreatedDate DESC
                LIMIT 20
            ];
        } catch (Exception e) {
            throw new AuraHandledException(e.getMessage());
        }
    }

    @AuraEnabled
    public static String generateAISummary(String caseId) {
        try {
            List<Case> caseRecords = [
                SELECT
                    Id,
                    CaseNumber,
                    Subject,
                    Description,
                    Status,
                    Priority,
                    CreatedDate,
                    Origin,
                    Contact.Name,
                    Account.Name
                FROM Case
                WHERE Id = :caseId
                WITH SECURITY_ENFORCED
                LIMIT 1
            ];

            if (caseRecords.isEmpty()) {
                return 'Error: Case not found.';
            }

            Case selectedCase = caseRecords[0];
            Map<String, ConnectApi.WrappedValue> inputParams = new Map<String, ConnectApi.WrappedValue>();
            inputParams.put('Input:caseSubject', wrapValue(selectedCase.Subject));
            inputParams.put('Input:caseDescription', wrapValue(selectedCase.Description));
            inputParams.put('Input:casePriority', wrapValue(selectedCase.Priority));
            inputParams.put('Input:caseStatus', wrapValue(selectedCase.Status));
            inputParams.put(
                'Input:caseContext',
                wrapValue(
                    'Contact: ' +
                        (selectedCase.Contact != null ? selectedCase.Contact.Name : 'Unknown Contact') +
                        ' | Account: ' +
                        (selectedCase.Account != null ? selectedCase.Account.Name : 'Unknown Account') +
                        ' | Origin: ' +
                        (String.isNotBlank(selectedCase.Origin) ? selectedCase.Origin : 'Unknown')
                )
            );

            ConnectApi.EinsteinPromptTemplateGenerationsInput input =
                new ConnectApi.EinsteinPromptTemplateGenerationsInput();
            input.inputParams = inputParams;
            input.isPreview = false;
            input.additionalConfig = new ConnectApi.EinsteinLlmAdditionalConfigInput();
            input.additionalConfig.applicationName = 'AICaseDashboard';

            ConnectApi.EinsteinPromptTemplateGenerationsRepresentation output =
                ConnectApi.EinsteinLLM.generateMessagesForPromptTemplate('Case_AI_Summary', input);

            if (output.generations != null && !output.generations.isEmpty()) {
                return output.generations[0].text;
            }

            return 'Error: No AI response generated.';
        } catch (Exception e) {
            return 'Error: ' + e.getMessage();
        }
    }

    private static ConnectApi.WrappedValue wrapValue(String value) {
        ConnectApi.WrappedValue wrapped = new ConnectApi.WrappedValue();
        wrapped.value = String.isNotBlank(value) ? value : '';
        return wrapped;
    }
}
