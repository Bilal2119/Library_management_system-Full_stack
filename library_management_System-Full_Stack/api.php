<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

$host     = '127.0.0.1';
$dbname   = 'reading_nest';
$username = 'root';
$password = ''; // Default XAMPP/WAMP password

try {
    $pdo = new PDO("mysql:host=$host;dbname=$dbname;charset=utf8mb4", $username, $password, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC
    ]);
} catch (PDOException $e) {
    echo json_encode(['status' => 'error', 'message' => 'Database connection failed: ' . $e->getMessage()]);
    exit();
}

$action = $_GET['action'] ?? '';
$input  = json_decode(file_get_contents('php://input'), true) ?? $_POST;

try {
    switch ($action) {

        case 'login':
            $user = $input['username'] ?? '';
            $pass = $input['password'] ?? '';

            if ($user === 'admin' && $pass === 'admin123') {
                echo json_encode(['status' => 'success', 'user' => ['username' => 'admin', 'role' => 'Librarian']]);
                exit();
            }

            $stmt = $pdo->prepare("SELECT * FROM users WHERE username = :user");
            $stmt->execute([':user' => $user]);
            $account = $stmt->fetch();

            if ($account && password_verify($pass, $account['password'])) {
                echo json_encode(['status' => 'success', 'user' => ['username' => $account['username'], 'role' => $account['role']]]);
            } else {
                echo json_encode(['status' => 'error', 'message' => 'Invalid username or password.']);
            }
            break;

        case 'get_all':
            $books        = $pdo->query("SELECT id, title, author, category, isbn, (available = 1) AS available FROM books ORDER BY id DESC")->fetchAll();
            $members      = $pdo->query("SELECT * FROM members ORDER BY id DESC")->fetchAll();
            $transactions = $pdo->query("SELECT transactionId, bookId, memberId, issueDate, dueDate, returnDate, CAST(fine AS DOUBLE) as fine, (returned = 1) AS returned FROM transactions ORDER BY transactionId DESC")->fetchAll();
            $reservations = $pdo->query("SELECT reservationId, bookId, memberId, reservationDate, (active = 1) AS active FROM reservations ORDER BY reservationId DESC")->fetchAll();

            foreach ($books as &$b) { $b['id'] = (int)$b['id']; $b['available'] = (bool)$b['available']; }
            foreach ($members as &$m) { $m['id'] = (int)$m['id']; }
            foreach ($transactions as &$t) {
                $t['transactionId'] = (int)$t['transactionId'];
                $t['bookId']        = (int)$t['bookId'];
                $t['memberId']      = (int)$t['memberId'];
                $t['returned']      = (bool)$t['returned'];
                $t['returnDate']    = $t['returnDate'] ?? '';
            }
            foreach ($reservations as &$r) {
                $r['reservationId'] = (int)$r['reservationId'];
                $r['bookId']        = (int)$r['bookId'];
                $r['memberId']      = (int)$r['memberId'];
                $r['active']        = (bool)$r['active'];
            }

            echo json_encode(['status' => 'success', 'data' => [
                'books'        => $books,
                'members'      => $members,
                'transactions' => $transactions,
                'reservations' => $reservations
            ]]);
            break;

        case 'save_book':
            $id        = isset($input['id']) && $input['id'] ? (int)$input['id'] : null;
            $title     = trim($input['title'] ?? '');
            $author    = trim($input['author'] ?? '');
            $category  = trim($input['category'] ?? '');
            $isbn      = trim($input['isbn'] ?? '');
            $available = filter_var($input['available'] ?? true, FILTER_VALIDATE_BOOLEAN) ? 1 : 0;

            if ($id) {
                $stmt = $pdo->prepare("UPDATE books SET title = :t, author = :a, category = :c, isbn = :i, available = :av WHERE id = :id");
                $stmt->execute([':t' => $title, ':a' => $author, ':c' => $category, ':i' => $isbn, ':av' => $available, ':id' => $id]);
            } else {
                $stmt = $pdo->prepare("INSERT INTO books (title, author, category, isbn, available) VALUES (:t, :a, :c, :i, :av)");
                $stmt->execute([':t' => $title, ':a' => $author, ':c' => $category, ':i' => $isbn, ':av' => $available]);
            }
            echo json_encode(['status' => 'success']);
            break;

        case 'delete_book':
            $id = (int)($input['id'] ?? 0);
            $stmt = $pdo->prepare("DELETE FROM books WHERE id = :id");
            $stmt->execute([':id' => $id]);
            echo json_encode(['status' => 'success']);
            break;

        case 'save_member':
            $id    = isset($input['id']) && $input['id'] ? (int)$input['id'] : null;
            $name  = trim($input['name'] ?? '');
            $phone = trim($input['phone'] ?? '');
            $email = trim($input['email'] ?? '');

            if ($id) {
                $stmt = $pdo->prepare("UPDATE members SET name = :n, phone = :p, email = :e WHERE id = :id");
                $stmt->execute([':n' => $name, ':p' => $phone, ':e' => $email, ':id' => $id]);
            } else {
                $stmt = $pdo->prepare("INSERT INTO members (name, phone, email) VALUES (:n, :p, :e)");
                $stmt->execute([':n' => $name, ':p' => $phone, ':e' => $email]);
            }
            echo json_encode(['status' => 'success']);
            break;

        case 'delete_member':
            $id = (int)($input['id'] ?? 0);
            $stmt = $pdo->prepare("DELETE FROM members WHERE id = :id");
            $stmt->execute([':id' => $id]);
            echo json_encode(['status' => 'success']);
            break;

        case 'issue_book':
            $bookId   = (int)($input['bookId'] ?? 0);
            $memberId = (int)($input['memberId'] ?? 0);
            $issueDate= $input['issueDate'] ?? date('Y-m-d');
            $dueDate  = $input['dueDate'] ?? date('Y-m-d', strtotime('+14 days'));

            $pdo->beginTransaction();

            $stmt = $pdo->prepare("INSERT INTO transactions (bookId, memberId, issueDate, dueDate, returned) VALUES (:b, :m, :i, :d, 0)");
            $stmt->execute([':b' => $bookId, ':m' => $memberId, ':i' => $issueDate, ':d' => $dueDate]);

            $stmt = $pdo->prepare("UPDATE books SET available = 0 WHERE id = :b");
            $stmt->execute([':b' => $bookId]);

            $pdo->commit();
            echo json_encode(['status' => 'success']);
            break;

        case 'return_book':
            $txId       = (int)($input['transactionId'] ?? 0);
            $returnDate = $input['returnDate'] ?? date('Y-m-d');
            $fine       = (float)($input['fine'] ?? 0);

            $pdo->beginTransaction();

            $stmt = $pdo->prepare("SELECT bookId FROM transactions WHERE transactionId = :id");
            $stmt->execute([':id' => $txId]);
            $tx = $stmt->fetch();

            if ($tx) {
                $stmt = $pdo->prepare("UPDATE transactions SET returned = 1, returnDate = :rd, fine = :f WHERE transactionId = :id");
                $stmt->execute([':rd' => $returnDate, ':f' => $fine, ':id' => $txId]);

                $stmt = $pdo->prepare("UPDATE books SET available = 1 WHERE id = :b");
                $stmt->execute([':b' => $tx['bookId']]);

                $stmt = $pdo->prepare("UPDATE reservations SET active = 0 WHERE bookId = :b AND active = 1");
                $stmt->execute([':b' => $tx['bookId']]);
            }

            $pdo->commit();
            echo json_encode(['status' => 'success']);
            break;

        case 'save_reservation':
            $bookId          = (int)($input['bookId'] ?? 0);
            $memberId        = (int)($input['memberId'] ?? 0);
            $reservationDate = $input['reservationDate'] ?? date('Y-m-d');

            $stmt = $pdo->prepare("INSERT INTO reservations (bookId, memberId, reservationDate, active) VALUES (:b, :m, :r, 1)");
            $stmt->execute([':b' => $bookId, ':m' => $memberId, ':r' => $reservationDate]);
            echo json_encode(['status' => 'success']);
            break;

        case 'cancel_reservation':
            $resId = (int)($input['reservationId'] ?? 0);
            $stmt = $pdo->prepare("UPDATE reservations SET active = 0 WHERE reservationId = :id");
            $stmt->execute([':id' => $resId]);
            echo json_encode(['status' => 'success']);
            break;

        default:
            echo json_encode(['status' => 'error', 'message' => 'Invalid endpoint action.']);
            break;
    }
} catch (Exception $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
}
?>