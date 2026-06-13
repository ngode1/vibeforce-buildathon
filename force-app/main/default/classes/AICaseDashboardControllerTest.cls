@IsTest
private class AICaseDashboardControllerTest {
    @IsTest
    static void testGetOpenCases() {
        List<Case> testCases = new List<Case>{
            new Case(
                Subject = 'Test Case One',
                Description = 'Description one',
                Priority = 'High',
                Status = 'New',
                Origin = 'Phone'
            ),
            new Case(
                Subject = 'Test Case Two',
                Description = 'Description two',
                Priority = 'Medium',
                Status = 'Working',
                Origin = 'Email'
            )
        };
        insert testCases;

        Test.startTest();
        List<Case> results = AICaseDashboardController.getOpenCases();
        Test.stopTest();

        System.assert(results.size() >= 2, 'Expected at least two open cases.');
    }

    @IsTest
    static void testGenerateAISummaryReturnsString() {
        Case testCase = new Case(
            Subject = 'Login issue',
            Description = 'User cannot log in.',
            Priority = 'High',
            Status = 'New',
            Origin = 'Phone'
        );
        insert testCase;

        Test.startTest();
        String response = AICaseDashboardController.generateAISummary(testCase.Id);
        Test.stopTest();

        System.assertNotEquals(null, response, 'Expected a response string.');
    }

    @IsTest
    static void testGenerateAISummaryInvalidCase() {
        Test.startTest();
        String response = AICaseDashboardController.generateAISummary(
            '500000000000000AAA'
        );
        Test.stopTest();

        System.assert(response.startsWith('Error:'), 'Expected error message for invalid case.');
    }
}
