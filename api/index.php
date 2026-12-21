<?php
require_once __DIR__ . '/common.php';
$routes = [
  'GET /api/health' => 'Server API aktif',
  'POST /api/login' => 'Login dan memperoleh token Bearer',
  'GET /api/me' => 'Melihat profil akun yang sedang login',
  'GET /api/members' => 'Melihat daftar anggota (login)',
  'POST /api/members' => 'Menambah anggota (admin)',
  'GET /api/products' => 'Melihat katalog produk koperasi',
  'POST /api/products' => 'Menambah produk (admin)',
  'PATCH /api/products?id=1' => 'Mengubah produk (admin)',
  'DELETE /api/products?id=1' => 'Menonaktifkan produk (admin)',
  'GET /api/transactions' => 'Melihat transaksi (login)',
  'POST /api/transactions' => 'Membuat transaksi penjualan',
  'POST /api/ai/chat' => 'Meminta bantuan AI lewat OmniRoute (key hanya di server)',
  'GET /api/ai/history' => 'Melihat riwayat chat milik akun aktif',
];
$requestPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
if (isset($_GET['route'])) {
  $route = trim((string)$_GET['route'], '/');
  $path = '/api' . ($route !== '' ? '/' . $route : '');
} else {
  $apiPathPosition = strpos($requestPath, '/api/');
  if ($apiPathPosition !== false) {
    $path = substr($requestPath, $apiPathPosition);
  } elseif (preg_match('~(?:^|/)api/?$~', $requestPath)) {
    $path = '/api';
  } else {
    $path = $requestPath;
  }
}
if ($path === '/api' || $path === '/api/') {
  jsonResponse(['success'=>true,'name'=>'Koperasi Kampus API','version'=>'1.0.0','endpoints'=>$routes]);
}
if ($path === '/api/health' && method()==='GET') jsonResponse(['success'=>true,'message'=>'API aktif','time'=>date(DATE_ATOM)]);
if ($path === '/api/login' && method()==='POST') {
  $d=inputJson(); $username=requiredString($d,'username',80); $password=(string)($d['password']??'');
  $st=db()->prepare('SELECT id,username,password_hash,role FROM users WHERE username=? LIMIT 1'); $st->execute([$username]); $u=$st->fetch();
  if (!$u || $u['role']!=='admin' || !password_verify($password,$u['password_hash'])) jsonResponse(['success'=>false,'message'=>'Username atau password salah.'],401);
  $token=bin2hex(random_bytes(32)); $hash=hash('sha256',$token); $expires=date('Y-m-d H:i:s',time()+8*3600);
  db()->prepare('INSERT INTO api_tokens(user_id,token_hash,expires_at) VALUES(?,?,?)')->execute([$u['id'],$hash,$expires]);
  jsonResponse(['success'=>true,'message'=>'Login berhasil','token'=>$token,'token_type'=>'Bearer','expires_at'=>$expires,'user'=>['id'=>(int)$u['id'],'username'=>$u['username'],'role'=>$u['role']]]);
}
if ($path === '/api/me' && method()==='GET') { $u=currentUser(); unset($u['member_id']); jsonResponse(['success'=>true,'data'=>$u]); }

if ($path === '/api/members' && method()==='GET') {
  $u=currentUser(); $q=trim((string)($_GET['q']??'')); $sql='SELECT m.id,m.member_code,m.full_name,m.email,m.phone,m.created_at FROM members m'; $conditions=[]; $args=[];
  if ($u['role']!=='admin') { $conditions[]='m.user_id=?'; $args[]=(int)$u['id']; }
  if ($q!=='') { $conditions[]='(m.full_name LIKE ? OR m.member_code LIKE ?)'; $args[]="%$q%"; $args[]="%$q%"; }
  if ($conditions) $sql.=' WHERE '.implode(' AND ',$conditions);
  $sql.=' ORDER BY id DESC LIMIT 200'; $st=db()->prepare($sql);$st->execute($args);jsonResponse(['success'=>true,'data'=>$st->fetchAll()]);
}
if ($path === '/api/members' && method()==='POST') {
  requireAdmin(); $d=inputJson(); $code=requiredString($d,'member_code',30);$name=requiredString($d,'full_name',120);
  $email=trim((string)($d['email']??''));$phone=trim((string)($d['phone']??''));
  if ($email!=='' && !filter_var($email,FILTER_VALIDATE_EMAIL)) jsonResponse(['success'=>false,'message'=>'Format email tidak valid.'],422);
  db()->prepare('INSERT INTO members(member_code,full_name,email,phone) VALUES(?,?,?,?)')->execute([$code,$name,$email?:null,$phone?:null]);
  jsonResponse(['success'=>true,'message'=>'Anggota berhasil ditambahkan','id'=>(int)db()->lastInsertId()],201);
}

if ($path === '/api/products' && method()==='GET') {
  $q=trim((string)($_GET['q']??''));$sql='SELECT id,sku,name,description,category,price,stock,min_stock,active FROM products WHERE active=1';$args=[];
  if($q!==''){$sql.=' AND (name LIKE ? OR sku LIKE ? OR category LIKE ?)';$args=["%$q%","%$q%","%$q%"];} $sql.=' ORDER BY name LIMIT 200';$st=db()->prepare($sql);$st->execute($args);jsonResponse(['success'=>true,'data'=>$st->fetchAll()]);
}
if ($path === '/api/products' && method()==='POST') {
  requireAdmin();$d=inputJson();$sku=requiredString($d,'sku',40);$name=requiredString($d,'name',120);$category=trim((string)($d['category']??'Lainnya'));$price=money($d['price']??null);$stock=filter_var($d['stock']??null,FILTER_VALIDATE_INT);$minStock=filter_var($d['min_stock']??5,FILTER_VALIDATE_INT);
  if($category===''||mb_strlen($category)>80)jsonResponse(['success'=>false,'message'=>'Kategori wajib diisi (maksimal 80 karakter).'],422);
  if($stock===false||$stock<0||$minStock===false||$minStock<0)jsonResponse(['success'=>false,'message'=>'Stok dan batas minimum harus bilangan bulat nol atau lebih.'],422);
  try {
    db()->prepare('INSERT INTO products(sku,name,description,category,price,stock,min_stock) VALUES(?,?,?,?,?,?,?)')->execute([$sku,$name,trim((string)($d['description']??''))?:null,$category,$price,$stock,$minStock]);
  } catch (PDOException $error) {
    if ((int)($error->errorInfo[1] ?? 0) === 1062) {
      jsonResponse(['success'=>false,'message'=>'SKU sudah digunakan. Gunakan SKU lain.'],409);
    }
    throw $error;
  }
  jsonResponse(['success'=>true,'message'=>'Produk ditambahkan','id'=>(int)db()->lastInsertId()],201);
}
if ($path === '/api/products' && method()==='PATCH') {
  requireAdmin();$id=filter_var($_GET['id']??null,FILTER_VALIDATE_INT);if(!$id)jsonResponse(['success'=>false,'message'=>'Parameter id wajib berupa angka.'],422);$d=inputJson();
  $st=db()->prepare('SELECT * FROM products WHERE id=?');$st->execute([$id]);$old=$st->fetch();if(!$old)jsonResponse(['success'=>false,'message'=>'Produk tidak ditemukan.'],404);
  $name=trim((string)($d['name']??$old['name']));$category=trim((string)($d['category']??$old['category']));$price=isset($d['price'])?money($d['price']):(float)$old['price'];$stock=isset($d['stock'])?filter_var($d['stock'],FILTER_VALIDATE_INT):(int)$old['stock'];$minStock=isset($d['min_stock'])?filter_var($d['min_stock'],FILTER_VALIDATE_INT):(int)$old['min_stock'];
  if($name===''||$category===''||mb_strlen($category)>80||$stock===false||$stock<0||$minStock===false||$minStock<0)jsonResponse(['success'=>false,'message'=>'Nama, kategori, stok, atau batas minimum tidak valid.'],422);
  db()->prepare('UPDATE products SET name=?,description=?,category=?,price=?,stock=?,min_stock=? WHERE id=?')->execute([$name,trim((string)($d['description']??$old['description']))?:null,$category,$price,$stock,$minStock,$id]);jsonResponse(['success'=>true,'message'=>'Produk diperbarui']);
}
if ($path === '/api/products' && method()==='DELETE') {
  requireAdmin();$id=filter_var($_GET['id']??null,FILTER_VALIDATE_INT);if(!$id)jsonResponse(['success'=>false,'message'=>'Parameter id wajib.'],422);db()->prepare('UPDATE products SET active=0 WHERE id=?')->execute([$id]);jsonResponse(['success'=>true,'message'=>'Produk dinonaktifkan']);
}

if ($path === '/api/transactions' && method()==='GET') {
  $u=currentUser();$sql='SELECT t.id,t.invoice_no,t.total,t.status,t.created_at,m.full_name AS member_name FROM transactions t LEFT JOIN members m ON m.id=t.member_id';$args=[];
  if($u['role']!=='admin'){$sql.=' WHERE m.user_id=?';$args[]=$u['id'];}$sql.=' ORDER BY t.id DESC LIMIT 100';$st=db()->prepare($sql);$st->execute($args);jsonResponse(['success'=>true,'data'=>$st->fetchAll()]);
}
if ($path === '/api/transactions' && method()==='POST') {
  $u=currentUser();$d=inputJson();$items=$d['items']??null;if(!is_array($items)||count($items)<1||count($items)>50)jsonResponse(['success'=>false,'message'=>'items harus berisi 1 sampai 50 item.'],422);
  $memberId=$u['member_id']??null;if($u['role']==='admin'&&isset($d['member_id']))$memberId=(int)$d['member_id'];
  $pdo=db();$pdo->beginTransaction();try{$total=0;$clean=[];
    foreach($items as $it){$pid=filter_var($it['product_id']??null,FILTER_VALIDATE_INT);$qty=filter_var($it['quantity']??null,FILTER_VALIDATE_INT);if(!$pid||!$qty||$qty<1||$qty>1000)throw new InvalidArgumentException('ID produk atau jumlah tidak valid.');
      $st=$pdo->prepare('SELECT id,name,price,stock FROM products WHERE id=? AND active=1 FOR UPDATE');$st->execute([$pid]);$p=$st->fetch();if(!$p)throw new InvalidArgumentException('Produk tidak ditemukan.');if((int)$p['stock']<$qty)throw new InvalidArgumentException('Stok tidak mencukupi untuk '.$p['name']);$line=(float)$p['price']*$qty;$total+=$line;$clean[]=['product'=>$p,'qty'=>$qty,'line'=>$line];}
    $invoice='KK-'.date('Ymd').'-'.strtoupper(bin2hex(random_bytes(3)));$pdo->prepare('INSERT INTO transactions(invoice_no,member_id,total,status,created_by) VALUES(?,?,?,\'completed\',?)')->execute([$invoice,$memberId,$total,$u['id']]);$tid=(int)$pdo->lastInsertId();
    foreach($clean as $c){$pdo->prepare('INSERT INTO transaction_items(transaction_id,product_id,quantity,unit_price,subtotal) VALUES(?,?,?,?,?)')->execute([$tid,$c['product']['id'],$c['qty'],$c['product']['price'],$c['line']]);$pdo->prepare('UPDATE products SET stock=stock-? WHERE id=?')->execute([$c['qty'],$c['product']['id']]);}
    $pdo->commit();jsonResponse(['success'=>true,'message'=>'Transaksi berhasil dibuat','data'=>['id'=>$tid,'invoice_no'=>$invoice,'total'=>round($total,2),'status'=>'completed']],201);
  }catch(InvalidArgumentException $e){$pdo->rollBack();jsonResponse(['success'=>false,'message'=>$e->getMessage()],422);}catch(Throwable $e){$pdo->rollBack();throw $e;}
}

if ($path === '/api/ai/history' && method()==='GET') {
  $u=currentUser();
  $st=db()->prepare('SELECT id,question,answer,created_at FROM ai_chat_history WHERE user_id=? ORDER BY id DESC LIMIT 100');
  $st->execute([(int)$u['id']]);
  jsonResponse(['success'=>true,'data'=>$st->fetchAll()]);
}
if ($path === '/api/ai/chat' && method()==='POST') {
  $u=currentUser();$d=inputJson();$message=requiredString($d,'message',2000);
  if(OMNIROUTE_API_KEY===''||OMNIROUTE_MODEL==='')jsonResponse(['success'=>false,'message'=>'Chatbot belum dikonfigurasi. Isi AI_MODEL dan OMNIROUTE_API_KEY di .env. Fitur koperasi lainnya tetap dapat digunakan.'],503);
  $payload=['model'=>OMNIROUTE_MODEL,'messages'=>[['role'=>'system','content'=>'Kamu adalah asisten informasi Koperasi Kampus. Jawab dalam Bahasa Indonesia dengan jelas. Gunakan Markdown sederhana untuk judul, daftar, dan teks tebal. Jangan mengarang data transaksi atau stok. Jika informasi tidak tersedia, katakan demikian.'],['role'=>'user','content'=>$message]],'temperature'=>0.4];
  $ch=curl_init(OMNIROUTE_URL);curl_setopt_array($ch,[CURLOPT_POST=>true,CURLOPT_RETURNTRANSFER=>true,CURLOPT_HTTPHEADER=>['Content-Type: application/json','Authorization: Bearer '.OMNIROUTE_API_KEY],CURLOPT_POSTFIELDS=>json_encode($payload),CURLOPT_CONNECTTIMEOUT=>8,CURLOPT_TIMEOUT=>25]);$raw=curl_exec($ch);$err=curl_error($ch);$status=(int)curl_getinfo($ch,CURLINFO_HTTP_CODE);curl_close($ch);
  if($raw===false||$status<200||$status>=300)jsonResponse(['success'=>false,'message'=>'Layanan AI sedang gagal atau lambat. Silakan coba lagi atau lanjutkan secara manual.','detail'=>($status?('HTTP '.$status):$err)],502);
  $resp=json_decode($raw,true);$answer=$resp['choices'][0]['message']['content']??null;if(!is_string($answer)||trim($answer)==='')jsonResponse(['success'=>false,'message'=>'AI tidak mengembalikan jawaban yang dapat digunakan. Silakan isi manual.'],502);
  $st=db()->prepare('INSERT INTO ai_chat_history(user_id,question,answer) VALUES(?,?,?)');
  $st->execute([(int)$u['id'],$message,$answer]);
  jsonResponse(['success'=>true,'data'=>['answer'=>$answer,'review_required'=>true]]);
}
jsonResponse(['success'=>false,'message'=>'Endpoint tidak ditemukan. Buka /api untuk daftar endpoint.'],404);
