/**
 * Text similarity between submissions.
 *
 * Method: Jaccard similarity of word sets.
 *   1. Lower-case the text, replace punctuation with spaces, split on spaces.
 *   2. Keep words longer than 2 characters (drops "a", "of", "to", ...).
 *   3. score = |shared words| / |all distinct words in either text| × 100
 *
 * Limitations (stated so results are not over-interpreted):
 *   - Word order is ignored, so reordered or paraphrased text can still score
 *     high, and two essays on the same topic share vocabulary naturally.
 *   - It is a screening signal for a teacher to review, NOT proof of
 *     plagiarism and not AI-based detection.
 */
function getWords(text) {
    return text.toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter(word => word.length > 2);
}

export function similarityScore(text1, text2) {
    const words1 = new Set(getWords(text1));
    const words2 = new Set(getWords(text2));

    if (!words1.size || !words2.size) return 0;

    let common = 0;
    for (const word of words1) {
        if (words2.has(word)) common++;
    }

    const total = new Set([...words1, ...words2]).size;
    return Math.round((common / total) * 100);
}

export function similarityLevel(score) {
    if (score >= 70) return "High";
    if (score >= 40) return "Medium";
    return "Low";
}

/** Compare every pair of submissions (n·(n−1)/2 comparisons), highest first. */
export function compareSubmissions(submissions) {
    const comparisons = [];

    for (let i = 0; i < submissions.length; i++) {
        for (let j = i + 1; j < submissions.length; j++) {
            const first = submissions[i];
            const second = submissions[j];
            const score = similarityScore(first.extractedText, second.extractedText);

            comparisons.push({
                studentOne: { id: first.studentId?._id, name: first.studentId?.name || "Unknown" },
                studentTwo: { id: second.studentId?._id, name: second.studentId?.name || "Unknown" },
                similarityPercentage: score,
                level: similarityLevel(score)
            });
        }
    }

    return comparisons.sort((a, b) => b.similarityPercentage - a.similarityPercentage);
}
