// lists.js: controlled vocabularies shared by models, validation and the engine.
// Keep in sync with the constants section of public/js/core.js (tests/project.test.js checks this).
module.exports = {
  STATES: ['Andhra Pradesh','Bihar','Chhattisgarh','Delhi','Gujarat','Haryana','Himachal Pradesh','Jharkhand','Karnataka','Kerala','Madhya Pradesh','Maharashtra','Odisha','Punjab','Rajasthan','Tamil Nadu','Telangana','Uttar Pradesh','Uttarakhand','West Bengal','Other'],
  EDUCATION: ['Class 8','Class 9 to 11','Class 12','Diploma','Undergraduate','Postgraduate','Not studying'],
  OCCUPATION: ['Student','Job seeker','Self-employed','Farmer','Street vendor','Homemaker','Other'],
  GENDER: ['Female','Male','Other'],
  CATEGORIES: ['Education and scholarships','Employment and business','Financial inclusion and security','Women and health','Agriculture and housing'],
  TARGETS: ['Student','Job seeker','Entrepreneur','Women','Farmer','Everyone'],
  CRITERION_KEYS: ['age','state','educationLevel','occupation','annualFamilyIncome','gender','note'],
  OPERATORS: ['EQ','IN','NOT_IN','LTE','GTE','BETWEEN','NOTE'],
  STATUSES: ['verified','needs_verification','under_review','outdated'],
  TOPICS: ['general','error','suggest','privacy','grievance','partner']
};
