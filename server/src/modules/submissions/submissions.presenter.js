/**
 * The public shape of a submission. Server-internal fields (filePath,
 * extractedText) never leave the API.
 */
export function presentSubmission(submission) {
    const plain = typeof submission.toObject === "function" ? submission.toObject({ virtuals: true }) : submission;
    const assignment = plain.assignmentId && typeof plain.assignmentId === "object" && "title" in plain.assignmentId
        ? plain.assignmentId
        : null;

    return {
        id: plain._id,
        _id: plain._id,
        assignmentId: assignment ? assignment._id : plain.assignmentId,
        studentId: plain.studentId,
        submittedAt: plain.submittedAt,
        status: plain.status,
        feedback: plain.feedback,
        fileName: plain.fileName,
        hasFile: Boolean(plain.filePath),
        attempt: plain.attempt ?? 1,
        history: (plain.history || []).map(version => ({
            attempt: version.attempt,
            fileName: version.fileName,
            status: version.status,
            submittedAt: version.submittedAt
        })),
        grade: plain.grade
            ? {
                score: plain.grade.score,
                maxScore: plain.grade.maxScore,
                percentage: Math.round((plain.grade.score / plain.grade.maxScore) * 1000) / 10,
                gradedAt: plain.grade.gradedAt
            }
            : null
    };
}
