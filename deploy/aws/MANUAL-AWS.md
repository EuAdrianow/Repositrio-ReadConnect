# ReadConnect — Manual de implantação na AWS

**Versão:** Pacote 08 — preparação de nuvem e personalização de perfis  
**Data:** 08/12/2026  
**Público:** integrante responsável pela implantação e testes do ReadConnect.

Este manual acompanha o ZIP de atualização. Ele descreve a instalação em um ambiente novo, a opção de migrar dados locais, o armazenamento de imagens e o serviço auxiliar Lambda. Nenhum recurso foi criado na AWS durante a preparação deste pacote. Os nomes, região, domínio, tamanhos e valores de exemplo devem ser substituídos pelos escolhidos pelo grupo.

## 1. Visão geral e arquitetura

```text
Navegador (HTTPS)
  | Angular + chamadas /api
  v
Internet Gateway -> EC2 pública (Nginx :443 / :80)
                      |-- Angular compilado
                      |-- Spring Boot 127.0.0.1:8080
                      |     |-- Aurora MySQL privado :3306 (TLS)
                      |     |-- IAM Role -> S3 (URLs pré-assinadas)
                      |     `-- HTTPS -> API Gateway -> Lambda Python
                      `-- /api/midia/publica/... -> redireciona ao S3
Navegador <-------- uploads PUT e downloads GET HTTPS --------> S3
```

- A EC2 hospeda frontend e backend na mesma máquina. Nginx entrega o Angular e encaminha `/api/` ao Java. A porta 8080 fica em loopback; não precisa ser aberta na internet.
- O Aurora MySQL usa o endpoint **writer** do cluster e um grupo de sub-redes privadas em duas zonas de disponibilidade. Os dados textuais, referências às imagens, favoritos, usuários e demais registros ficam no banco.
- O S3 mantém Block Public Access ativado. O backend autoriza um upload, cria uma URL PUT válida por cinco minutos, e confirma tamanho, MIME e assinatura inicial do arquivo. O objeto temporário é copiado dentro do S3 para a chave definitiva. O navegador carrega a imagem por redirecionamento para GET pré-assinado; os bytes não passam pela EC2, salvo a leitura de poucos bytes para validação.
- As imagens publicadas de capa, avatar, banner e análises são mídias de exibição pública: quem possuir a URL estável de uma imagem ainda referenciada consegue abri-la sem login. O bucket não é público nem oferece listagem anônima. Bloqueios impedem a navegação entre perfis, mas não revogam links já conhecidos. Não coloque documentos, mensagens privadas ou material confidencial nesse fluxo. Uma implementação de mídia privada exigirá autorização específica na leitura.
- A função Python calcula palavras, caracteres e leitura estimada de um texto enviado pelo backend através do API Gateway. O segredo de integração permanece no servidor e na Lambda. A interface tem contagem local mesmo quando a Lambda estiver desativada.

### Inventário dos arquivos de implantação

Todos ficam em `deploy/aws/` dentro do ZIP.

| Arquivo | Finalidade |
|---|---|
| `readconnect.env.example` | Variáveis de ambiente de produção, sem senhas reais |
| `readconnect.service` | Serviço systemd da API |
| `nginx-readconnect.conf` | Servidor Nginx e proxy da API |
| `rds-usuarios.sql.example` | Criação do schema e contas de menor privilégio |
| `s3-iam-policy.json` | Política IAM para a role EC2 |
| `s3-bucket-policy.json` | Política para exigir transporte TLS no bucket |
| `s3-cors.json` | CORS para uploads diretos do site |
| `s3-lifecycle.json` | Expiração de uploads temporários |
| `lambda-estatisticas.py` | Código Python da função Lambda |

## 2. Preparação e validação local

1. Receba o repositório **completo** do colega, incluindo todos os pacotes até 07E.3A. Este ZIP é incremental, não um repositório completo. Confirme a presença de `package.json`, `package-lock.json`, `angular.json`, `tsconfig.app.json`, `src/`, `backend/pom.xml` e Maven Wrapper.
2. Faça backup do banco MySQL local e do código. Não sobrescreva arquivos personalizados sem comparar as mudanças. Extraia a atualização na raiz do projeto.
3. Verifique que `backend/src/main/resources/db/migration/` contém V1 a V5. V1–V4 não foram alteradas. A V5 adiciona `banner_url`, `obras_favoritas` e `uploads_midia`. Não execute o SQL V5 manualmente: Flyway o aplicará. Em banco existente, confira as permissões da conta de migração.
4. Use Java 21, Node compatível com a versão do Angular do projeto e as mesmas versões do lockfile. No Windows, na raiz:

```powershell
npm ci
npm run build
cd backend
.\mvnw.cmd -DskipTests clean package
```

5. Inicie pelo Eclipse com `DB_PASSWORD` e `DB_MIGRATION_PASSWORD` da instalação local. O perfil `prod` deve ficar desativado no ambiente local. O S3 estará desligado por padrão; a personalização de favoritos continua disponível. Para usar S3 de desenvolvimento, habilite `READCONNECT_S3_ENABLED=true`, indique `S3_BUCKET` e `AWS_REGION` e use credenciais temporárias da AWS CLI/SSO autorizadas para um bucket de teste. Não use as credenciais de produção no código.
6. Inicie o Angular com `ng serve --open`. O proxy definido no `angular.json` encaminha `/api/**` para `127.0.0.1:8080`. Abra `http://localhost:4200/api/status` e `http://localhost:8080/actuator/health`. Ambos devem retornar sucesso.
7. Teste login, cadastro, DEMO, perfil público, coleção de favoritos, catálogo, análise, chat, notificações, sugestão, suporte e moderação. Se houver erro de compilação, não implante ainda. O pacote foi verificado estaticamente; não foi compilado com as dependências completas nem testado contra o Aurora ou S3 reais.

## 3. Conta AWS, região e custos

1. Use uma conta do grupo ou ambiente educacional autorizado. Habilite MFA na conta raiz da AWS e use uma identidade IAM própria para operar os serviços. Não confunda o SUPER_ADMIN do ReadConnect com a conta raiz da AWS.
2. Escolha uma região que ofereça Aurora MySQL e os serviços necessários. O exemplo usa `us-east-1`; pode usar outra região se a turma determinar. Use a mesma região para EC2, Aurora, S3 e Lambda, salvo justificativa documentada.
3. Antes de criar recursos, configure AWS Budgets com alertas de custo real e previsto. Em `https://calculator.aws/`, monte uma estimativa de 730 horas/mês para EC2, EBS, IPv4 público, Aurora (instância ou ACUs, armazenamento e I/O), S3 (GB, solicitações e saída de dados), Lambda e API Gateway, além de DNS e logs quando aplicáveis. Não presuma que Aurora ou IP público sejam gratuitos. Guarde o link/arquivo de estimativa para o relatório.
4. Para uma demonstração acadêmica pequena, dimensione EC2 com pelo menos 2 GiB de RAM para a API e Nginx, compilando o projeto preferencialmente em outra máquina. Compare uma classe pequena provisionada de Aurora com Aurora Serverless v2 conforme as opções disponíveis e o orçamento. Nenhum tamanho nem preço é garantido neste manual.
5. Use tags como `Project=ReadConnect` e `Environment=demo` em todos os serviços. Configure uma janela de retenção de logs e um plano de encerramento depois da avaliação.

## 4. Criar VPC e grupos de segurança

No console AWS, abra VPC → Your VPCs → Create VPC. Exemplo de rede IPv4:

| Recurso | CIDR | Zona |
|---|---|---|
| VPC `readconnect-vpc` | 10.42.0.0/16 | Região escolhida |
| Subnet pública A | 10.42.1.0/24 | AZ A |
| Subnet privada DB A | 10.42.11.0/24 | AZ A |
| Subnet privada DB B | 10.42.12.0/24 | AZ B |

1. Habilite DNS resolution e DNS hostnames na VPC. Crie as sub-redes; A e B devem ser zonas distintas (os nomes reais dependem da conta).
2. Crie o Internet Gateway `readconnect-igw`, associe-o à VPC e crie uma tabela pública. Mantenha a rota local e adicione `0.0.0.0/0` → Internet Gateway. Associe somente a subnet pública a essa tabela.
3. Crie tabela privada com a rota local da VPC, associe as duas sub-redes do Aurora. O banco não precisa de NAT Gateway para esta arquitetura. Evite criar NAT por engano, pois gera custos.
4. Crie `sg-readconnect-ec2`: entrada TCP 80 e 443 a partir de `0.0.0.0/0` (e IPv6 apenas se configurado). Para SSH opcional, TCP 22 exclusivamente do IP público do responsável `/32`; prefira Session Manager. **Nenhuma entrada 8080 ou 3306.** Saída para 443 (S3, APIs e updates), 3306 com destino `sg-readconnect-rds` e demais saídas estritamente necessárias. Se usar regras iniciais de saída ampla para provisionar, revise-as antes da entrega; DNS da VPC é tratado pelo resolvedor AWS.
5. Crie `sg-readconnect-rds`: entrada TCP 3306 com origem **sg-readconnect-ec2**, não um CIDR público. Não autorize 0.0.0.0/0. Mantenha a política de saída mínima adequada ao RDS.
6. Em RDS → Subnet groups, crie `readconnect-db-subnets`, VPC correta, inclua somente as duas sub-redes privadas.

A porta 8080 está contemplada como conexão local entre Nginx e Spring Boot, sem regra pública no SG. Guarde capturas das tabelas de rota e SGs, ocultando IPs/identificadores se necessário.

## 5. Criar S3 e IAM

1. S3 → Create bucket. Tipo general purpose, nome globalmente único (ex.: `readconnect-grupo-<sufixo>`), região selecionada. Mantenha **Block all public access** ligado, Object Ownership = Bucket owner enforced e criptografia padrão SSE-S3. Para simplificar a demonstração, use versionamento desativado inicialmente. Se optar por versionamento, configure expiração de versões antigas e delete markers; exclusões da aplicação não removem versões anteriores por si só.
2. Em Permissions → Bucket policy, cole `s3-bucket-policy.json` após substituir o nome do bucket. Essa política exige HTTPS; não torna o bucket público.
3. Em Permissions → CORS, cole `s3-cors.json` com a origem exata do site, incluindo `https://`, sem barra final. Se fizer testes locais autorizados, acrescente `http://localhost:4200` somente no bucket de desenvolvimento. Não use origem `*` em produção. Caso mude domínio, atualize CORS.
4. Em Management → Lifecycle rules, crie regra para prefixo `readconnect/temporarios/`, expiração em 1 dia e abortar multipart incompleto após 1 dia. Alternativa CLI com a identidade de implantação, não a role de runtime:

```bash
aws s3api put-bucket-lifecycle-configuration \
  --bucket NOME_DO_BUCKET \
  --lifecycle-configuration file://deploy/aws/s3-lifecycle.json
```

5. IAM → Policies → Create policy → JSON. Cole `s3-iam-policy.json` substituindo o bucket. A política permite ListBucket limitado ao prefixo `readconnect/`, e GetObject, PutObject, DeleteObject limitados aos objetos desse prefixo. A cópia interna também precisa de GetObject e PutObject. Não conceda `s3:*`.
6. IAM → Roles → Create role → AWS service → EC2. Nome `ReadConnectEc2Role`. Associe a política criada e, se escolher Session Manager, a política gerenciada `AmazonSSMManagedInstanceCore`. Confirme a trust policy para `ec2.amazonaws.com`. Anote a role, não crie access keys.
7. O SDK Java usa a cadeia padrão de credenciais. Na EC2, o instance profile fornece credenciais temporárias automaticamente. Não defina `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` ou chaves em arquivos de produção.

### Fluxo, limites e limpeza das imagens

- Foto: até 1 MiB; banner, capa e cada anexo: até 5 MiB; até três anexos por análise. Formatos JPG, PNG e WEBP. A validação confirma metadados e assinatura inicial, mas não é antivírus ou validação completa do conteúdo.
- O backend confere identidade, cargo e propriedade do recurso antes de autorizar e de confirmar. A confirmação guarda referências estáveis no MySQL. As URLs PUT não são reutilizadas como URLs de exibição. As URLs GET expiram em 5 minutos e são geradas sob demanda.
- Ao substituir/remover imagem, apagar conta, obra ou análise, a chave entra em `arquivos_pendentes_exclusao`. A tarefa agendada tenta apagar até 50 objetos por minuto e mantém falhas na fila. Uploads incompletos ficam em prefixo temporário e são removidos pela lifecycle. Existe uma pequena janela de inconsistência se o processo cair durante a cópia; audite objetos definitivos não referenciados antes de excluir qualquer um. O armazenamento e o banco não constituem uma transação distribuída.
- Em produção, avalie limite de frequência de solicitações, quotas e varredura de arquivos, principalmente se abrir o cadastro ao público. Não registre URLs assinadas nem segredos em logs.

## 6. Criar Aurora MySQL privado

1. RDS → Databases → Create database → Standard create → **Amazon Aurora (MySQL Compatible)**. Se o professor exigir outra modalidade, confirme com ele. O esquema foi desenvolvido em MySQL 8.4 local; selecione uma edição Aurora MySQL compatível com as collations e SQL utilizados (Aurora MySQL versão 3, compatível com MySQL 8.0, ou versão compatível posterior disponível na região). Confirme com `SHOW COLLATION` os dois nomes antes de importar dados.
2. Identificador `readconnect-db`; cluster com uma instância writer para a demonstração, respeitando orçamento. Para produção real, planeje réplicas, disponibilidade e backup. Configure criptografia de armazenamento, retenção de backup e credencial mestre forte guardada de forma segura (ex.: Secrets Manager se disponível e previsto no custo).
3. Connectivity: VPC `readconnect-vpc`, subnet group `readconnect-db-subnets`, public access = No, security group `sg-readconnect-rds`. Remova SG padrão que não seja necessário. Port = 3306. Initial database name = `readconnect` se a opção aparecer; caso contrário o SQL da etapa 8 cria o schema.
4. Configure parâmetro de cluster `require_secure_transport=ON` caso não esteja habilitado; confirme o status e reinicie se exigido pelo console. Anote o endpoint **writer**, não o reader. Aguarde status Available antes de conectar.
5. Use os certificados RDS oficiais e verificação de identidade TLS. Não desative a validação do certificado para resolver erro de conexão.

## 7. Criar e preparar EC2 Linux

1. EC2 → Launch instances. Nome `readconnect-web`, AMI Ubuntu Server 24.04 LTS x86_64, tamanho segundo cálculo (ex.: 2 GiB de RAM ou superior). Subnet pública A, atribuição de IPv4 público ou Elastic IP (cobra conforme preços vigentes). SG `sg-readconnect-ec2`, IAM instance profile `ReadConnectEc2Role`, IMDSv2 obrigatório, EBS criptografado. Configure acesso por Session Manager ou chave SSH protegida.
2. No terminal da EC2:

```bash
sudo apt update
sudo apt install -y openjdk-21-jre-headless nginx mysql-client \
  curl unzip openssl certbot python3-certbot-nginx
java -version
sudo systemctl enable --now nginx
```

3. Confirme conectividade ao banco (troque o host). Se `getent` falhar, confira DNS, endpoint e VPC. Se o cliente MySQL der timeout, confira SG e subnet.

```bash
getent hosts SEU-WRITER-ENDPOINT.rds.amazonaws.com
```

4. Instale o AWS CLI v2 se não estiver disponível (guia oficial no final), então valide `aws sts get-caller-identity`. A identidade deve ser a role da instância, e não um usuário com chave fixa. Teste `aws s3api list-objects-v2 --bucket NOME_DO_BUCKET --prefix readconnect/ --max-keys 1`. Um resultado vazio é normal em bucket novo. Teste acesso negado a outro bucket e a prefixos não permitidos; não altere uma política global para contornar falha.

## 8. Criar usuários do banco e truststore TLS

Execute na EC2, ou por terminal autorizado dentro da VPC. O exemplo abaixo usa o bundle regional oficial do RDS. Troque `us-east-1` pela região efetiva.

```bash
REGION=us-east-1
sudo install -d -m 0750 -o root -g root /etc/readconnect
curl -fsSLo /tmp/rds-bundle.pem \
  "https://truststore.pki.rds.amazonaws.com/$REGION/$REGION-bundle.pem"
mysql -h SEU-WRITER-ENDPOINT.rds.amazonaws.com -P 3306 \
  -u SEU_USUARIO_MESTRE -p --ssl-mode=VERIFY_IDENTITY \
  --ssl-ca=/tmp/rds-bundle.pem
```

No cliente MySQL, execute o conteúdo de `deploy/aws/rds-usuarios.sql.example`, trocando as duas senhas de exemplo por senhas diferentes e fortes. Se já existirem contas, não recrie; use ALTER USER com cuidado e confirme SHOW GRANTS. As contas `%` são necessárias para IP dinâmico da EC2 e permanecem limitadas pela rede privada/SG e `REQUIRE SSL`.

```sql
SHOW COLLATION LIKE 'utf8mb4_0900_ai_ci';
SHOW COLLATION LIKE 'utf8mb4_0900_as_ci';
SHOW GRANTS FOR 'readconnect_app'@'%';
SHOW GRANTS FOR 'readconnect_migration'@'%';
EXIT;
```

O app usa privilégios de CRUD. Flyway usa outra credencial para DDL e DML. Nenhuma conta deve ter privilégios administrativos sobre outros bancos. Não use a conta mestre como datasource.

Agora crie o truststore Java. O script separa o PEM, importa apenas certificados autoassinados (raízes) e falha se nenhum for encontrado. A senha `changeit` protege um arquivo de certificados públicos; não é senha do banco.

```bash
mkdir -p /tmp/readconnect-rds-ca
cd /tmp/readconnect-rds-ca
awk '/BEGIN CERTIFICATE/{n++} n{print > ("ca-" n ".pem")}' \
  /tmp/rds-bundle.pem
rm -f /tmp/readconnect-rds-truststore.p12
n=0
for cert in ca-*.pem; do
  subject=$(openssl x509 -in "$cert" -noout -subject -nameopt RFC2253)
  issuer=$(openssl x509 -in "$cert" -noout -issuer -nameopt RFC2253)
  if [ "${subject#subject=}" = "${issuer#issuer=}" ]; then
    keytool -importcert -noprompt -alias "rds-root-$n" \
      -file "$cert" -keystore /tmp/readconnect-rds-truststore.p12 \
      -storetype PKCS12 -storepass changeit || exit 1
    n=$((n+1))
  fi
done
test "$n" -gt 0 || { echo 'Nenhuma raiz importada'; exit 1; }
sudo install -m 0644 /tmp/readconnect-rds-truststore.p12 \
  /etc/readconnect/rds-truststore.p12
keytool -list -keystore /tmp/readconnect-rds-truststore.p12 \
  -storepass changeit
```

O arquivo `readconnect.env.example` configura `sslMode=VERIFY_IDENTITY` e esse truststore no JDBC tanto para a conexão normal quanto para o Flyway. Se houver falha de certificação, revise a região, CA selecionada no RDS, validade do bundle, caminho e endpoint writer. Não use `sslMode=DISABLED`.

## 9. Escolher banco novo ou migração de dados

### Opção A — banco novo (recomendada para a demonstração)

Crie somente o schema e os usuários conforme etapa 8. Deixe o Flyway criar V1–V5 ao primeiro start da API. As categorias iniciais serão populadas; o catálogo não é importado automaticamente. A conta DEMO será provisionada. Defina `READCONNECT_ROOT_PASSWORD` apenas para a primeira inicialização da conta raiz. Cadastre algumas obras pelo painel e leitores de demonstração com senhas próprias. Remova a variável root do arquivo env depois de confirmar o login.

### Opção B — levar dados existentes do MySQL local

Faça isso apenas se o grupo quiser preservar os dados e tiver autorização para transferi-los. Um dump contém informações pessoais e hashes; não o coloque no GitHub, não o envie por mensagem pública e não use dados de usuários reais sem necessidade. Faça backup antes de qualquer ação. A migração entre MySQL local 8.4 e Aurora compatível com 8.0 pode exigir ajustes de versão; faça ensaio em schema/cluster de teste e valide as collations e constraints. Não altere as migrations históricas.

1. Pare as gravações da aplicação local. No Windows, use o `mysqldump` do MySQL instalado e o usuário administrador local (conexão Workbench `ReadConnect Local`). Abra terminal e ajuste o caminho do executável, se necessário:

```powershell
mysqldump -h localhost -P 3306 -u root -p --single-transaction `
  --set-gtid-purged=OFF --no-tablespaces --column-statistics=0 `
  --hex-blob --skip-triggers --result-file=readconnect-dump.sql readconnect
```

2. Transfira o arquivo com SCP ou canal seguro. Na EC2, importe em **schema vazio** antes da primeira inicialização da aplicação. Não use `--force`. Se a importação falhar, pare e resolva a incompatibilidade; não improvise no banco de produção.

```bash
mysql -h SEU-WRITER-ENDPOINT.rds.amazonaws.com -u SEU_USUARIO_MESTRE \
  -p --ssl-mode=VERIFY_IDENTITY --ssl-ca=/tmp/rds-bundle.pem \
  readconnect < readconnect-dump.sql
```

3. Confirme que `flyway_schema_history` foi importada e que os checksums V1–V4 coincidem com os arquivos do repositório. Apague apenas as sessões importadas para exigir novo login (`DELETE FROM readconnect.sessoes;`) na conexão mestre; não apague outras tabelas. Se havia mídias S3 de teste, copie os objetos definitivos correspondentes ao novo bucket por procedimento autorizado ou remova referências inválidas após backup. O dump do MySQL não contém os bytes do S3.
4. Inicie o aplicativo: Flyway aplica apenas migrations faltantes, inclusive V5 se ainda não existia. Não habilite `baseline-on-migrate` ou `clean` para mascarar checksum divergente. Confirme contas, categorias, obras, análises e vínculos. Remova o dump da EC2 depois de confirmar recuperação e guarde backup cifrado em local autorizado.

## 10. Implantar arquivos do frontend e backend

Na máquina de desenvolvimento, após os testes da etapa 2, compile os dois artefatos. O Angular deve gerar `dist/readconnect/browser/` (confirme o caminho real); o Java gera `backend/target/backend-0.0.1-SNAPSHOT.jar`. Use o JAR executável, não o `.original`. Transfira os arquivos para a EC2 via SCP ou canal seguro. Exemplo PowerShell com SSH autorizado (substitua usuário, host e chave):

```powershell
Compress-Archive -Path dist/readconnect/browser/* -DestinationPath frontend.zip -Force
scp -i caminho-chave.pem frontend.zip ubuntu@SEU_IP:/tmp/
scp -i caminho-chave.pem backend/target/backend-0.0.1-SNAPSHOT.jar ubuntu@SEU_IP:/tmp/backend.jar
scp -i caminho-chave.pem -r deploy/aws ubuntu@SEU_IP:/tmp/readconnect-aws
```

Alternativamente use o repositório privado e compile em ambiente autorizado. Não publique senhas, `.env`, chaves PEM ou dumps no repositório. Confirme que `frontend.zip` contém `index.html` na raiz e que os JS/CSS foram incluídos.

No terminal EC2:

```bash
sudo useradd --system --home /opt/readconnect --shell /usr/sbin/nologin readconnect
sudo install -d -o readconnect -g readconnect /opt/readconnect
sudo install -d -m 0750 -o root -g readconnect /etc/readconnect
sudo install -o root -g readconnect -m 0640 /tmp/backend.jar /opt/readconnect/backend.jar
sudo install -d -m 0755 /var/www/readconnect
sudo unzip -o /tmp/frontend.zip -d /var/www/readconnect
sudo install -m 0600 /tmp/readconnect-aws/readconnect.env.example \
  /etc/readconnect/readconnect.env
sudo nano /etc/readconnect/readconnect.env
```

Se o usuário do serviço já existir, ignore apenas a etapa useradd. No arquivo env, substitua o writer endpoint, senhas app e migration, região e bucket. Mantenha `SPRING_PROFILES_ACTIVE=prod`. `READCONNECT_ROOT_PASSWORD` é necessária somente ao provisionar pela primeira vez. Não coloque caracteres de controle/quebras de linha nas senhas do arquivo; use aspas e escape conforme a sintaxe systemd EnvironmentFile. Evite colar segredos em histórico de terminal.

```bash
sudo install -m 0644 /tmp/readconnect-aws/readconnect.service \
  /etc/systemd/system/readconnect.service
sudo systemctl daemon-reload
sudo systemctl enable --now readconnect
sudo systemctl status readconnect --no-pager
sudo journalctl -u readconnect -n 100 --no-pager
curl -fsS http://127.0.0.1:8080/actuator/health
curl -fsS http://127.0.0.1:8080/api/status
```

Não exponha Actuator pela internet. Se houver erro, confira as seções 8 e 15. Após login de administrador raiz, edite o env removendo `READCONNECT_ROOT_PASSWORD` e reinicie o serviço. Nunca compartilhe a senha raiz pelo repositório.

## 11. Configurar Nginx, DNS e HTTPS

1. Escolha um domínio/subdomínio controlado pelo grupo e crie registro A apontando para o IP estável da EC2. Exemplo `readconnect.seudominio.com.br`. Configure o mesmo domínio no arquivo Nginx e CORS S3.
2. Instale o virtual host. Substitua `SEU-DOMINIO` no arquivo pelo domínio real antes de instalar. Se precisar de IPv6, configure VPC, DNS AAAA e SG apropriados; caso contrário mantenha apenas o acesso IPv4 efetivo.

```bash
sudo nano /tmp/readconnect-aws/nginx-readconnect.conf
sudo install -m 0644 /tmp/readconnect-aws/nginx-readconnect.conf \
  /etc/nginx/sites-available/readconnect
sudo ln -s /etc/nginx/sites-available/readconnect /etc/nginx/sites-enabled/readconnect
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx
```

3. Com DNS resolvendo para a EC2 e portas 80/443 liberadas, emita certificado e configure redirecionamento HTTP→HTTPS:

```bash
sudo certbot --nginx -d readconnect.seudominio.com.br --redirect
sudo certbot renew --dry-run
```

Não faça demonstração com senhas reais em HTTP. Se não houver domínio, organize uma solução TLS válida com o grupo antes de publicar. Não use certificado autossinado para o público sem configurar a confiança. No console S3, AllowedOrigins deve conter `https://readconnect.seudominio.com.br` (origem real). Teste `https://.../api/status`, Home, F5 em rotas profundas como `/perfil` e `/biblioteca`. O Nginx encaminha `/api/` e devolve `index.html` para rotas Angular; não encaminha `/actuator/`.

## 12. Lambda e API Gateway — função auxiliar

A função fornecida não usa S3 ou banco. Ela recebe somente o texto da análise, calcula palavras e caracteres Unicode e leitura estimada a 200 palavras/minuto. Evite logs com o conteúdo enviado. O endpoint de integração é protegido por um segredo compartilhado; para produção pública de grande escala, prefira autenticação IAM SigV4 ou um autorizador dedicado, além de rate limiting. O endpoint não aceita chamadas sem o segredo, mas elas ainda podem gerar custo de invocação.

1. Lambda → Create function → Author from scratch. Nome `readconnect-estatisticas`, runtime Python suportado (ex.: 3.12), arquitetura de sua escolha, 128 MB, timeout 5 s. Crie execution role com `AWSLambdaBasicExecutionRole` para logs (ou política customizada limitada ao log group da função). Não conceda acesso ao banco ou bucket. Configure retenção de logs, ex. 7 dias.
2. Copie o conteúdo de `lambda-estatisticas.py` para `lambda_function.py`. Handler `lambda_function.lambda_handler`. Gere um segredo aleatório forte (mínimo 32 caracteres; `openssl rand -hex 32`). Configure variável de ambiente Lambda `READCONNECT_LAMBDA_SECRET` com o valor, sem divulgá-lo. Deploy.
3. API Gateway → Create API → HTTP API. Adicione integração Lambda, selecione a função e crie rota `POST /estatisticas`, stage `$default` com auto-deploy. Use throttling conservador, por exemplo 2 req/s e burst 5 para a demonstração (ajuste se necessário). Não precisa CORS no Gateway, pois o navegador chama o Spring Boot, não o Gateway. Confirme a permissão resource-based criada para o API Gateway invocar a função, limitada à API/rota.
4. Copie o invoke URL e acrescente `/estatisticas` (ou o stage nomeado, se escolhido). Na EC2, edite `/etc/readconnect/readconnect.env` e preencha:

```text
LAMBDA_URL="https://ID.execute-api.REGIAO.amazonaws.com/estatisticas"
LAMBDA_SECRET="MESMO_SEGREDO_CONFIGURADO_NA_LAMBDA"
```

5. Reinicie `sudo systemctl restart readconnect`. Entre como leitor, abra Nova análise, digite um texto e clique em **Calcular estatísticas na nuvem**. A resposta deve mostrar `AWS Lambda`, palavras, caracteres e minutos estimados. No console CloudWatch, confirme invocação e ausência de erros. Sem URL configurada, botão não aparece, mas o formulário e as estatísticas locais funcionam.
6. Teste negativo: chame a URL do Gateway sem segredo, com corpo JSON válido. Esperado HTTP 403. Não cole o segredo no navegador nem em exemplos públicos. O backend injeta o cabeçalho `X-ReadConnect-Key` na requisição server-to-server; o segredo não vai no bundle Angular. Não ative log de headers/body no API Gateway.

## 13. Testes de aceite — produção

Execute estes testes com duas contas leitoras de demonstração e uma administrativa. Anote a data, resultado e evidência de cada item; não use contas reais de terceiros.

| Teste | Resultado esperado |
|---|---|
| HTTPS, Home e F5 em rota Angular | Cadeado válido e rotas funcionam |
| `/api/status` | Aplicação UP, categorias carregadas |
| Login errado e DEMO | 401 para credencial incorreta; DEMO somente leitura |
| Cadastro e CRUD de obra | Banco Aurora persiste registros; leitor não edita obra |
| Perfil | Foto, banner e favoritos persistem após F5 e em outra conta |
| Análise | Criar, editar, curtir, comentar e excluir; até 3 imagens |
| Capa e anexo | Upload direto PUT S3 e GET S3, não bytes locais da EC2 |
| Upload inválido/maior que limite | Frontend e backend rejeitam |
| Tentativa de upload para outra conta | 403 |
| Substituir/remover imagens | Referências atualizadas; fila S3 processada |
| Seguir, chat e notificações | Interações persistentes, bloqueios respeitados |
| Sugestões, suporte, moderação | Permissões e status corretos |
| Lambda | Botão mostra resposta da função; CloudWatch registra invocação |
| Rede | RDS privado, 3306 só SG EC2; 8080 não público |
| IAM | Role EC2 presente; bucket privado; listagem anônima negada |

Para comprovar a persistência, use um cliente MySQL dentro da EC2 com TLS e a conta `readconnect_app` (consulta somente). Não exponha hashes, e-mails, textos de chat ou tokens em vídeo/relatório.

```sql
USE readconnect;
SELECT version, description, success FROM flyway_schema_history ORDER BY installed_rank;
SELECT COUNT(*) AS obras FROM obras;
SELECT COUNT(*) AS analises FROM analises;
SELECT COUNT(*) AS favoritos FROM obras_favoritas;
SELECT COUNT(*) AS anexos FROM anexos;
SELECT COUNT(*) AS pendentes FROM arquivos_pendentes_exclusao;
SHOW SESSION STATUS LIKE 'Ssl_cipher';
```

Abra DevTools → Network e filtre pelo host S3: observe o PUT para `/readconnect/temporarios/` e a resposta 302 em `/api/midia/publica/...`, seguida do GET do S3. Não mostre query string das URLs pré-assinadas em gravações; elas concedem acesso temporário. Na console S3, verifique prefixos e objetos. Teste acesso direto a um objeto sem assinatura: deve ser negado.

## 14. Atualização, backups e rollback

Antes de atualizar, faça snapshot do cluster, backup do artefato JAR e da pasta de frontend e preserve a versão anterior do repositório. Arquivos S3 precisam de backup independente. Compile e valide a versão nova localmente. Pare o serviço, substitua JAR, atualize os arquivos estáticos e reinicie. Faça `nginx -t` antes de alterar Nginx. Remova bundles antigos apenas depois de validar a versão nova. Evite sobrepor arquivo env com o template.

Flyway não reverte V5 automaticamente. Se o novo backend falhar, diagnostique antes de executar DDL; uma reversão de código pode ser incompatível com alterações posteriores. Restaure snapshot para **outro cluster** quando precisar recuperar dados, valide-o e só então altere endpoint. Não execute `DROP DATABASE` nem `flyway clean` em produção. Se importar novamente, verifique a consistência dos objetos S3.

## 15. Diagnóstico rápido

| Sintoma | O que verificar |
|---|---|
| `502 Bad Gateway` | `systemctl status readconnect`; logs; porta 8080 local |
| `Communications link failure` | Writer endpoint, SG RDS origem EC2, VPC, porta 3306 |
| `Access denied for user` | Nome/senha da conta app ou migration, grants, TLS |
| Erro SSL / PKIX | CA regional, truststore, endpoint writer, relógio do servidor |
| Flyway checksum mismatch | V1–V4 corretas do repositório; não faça repair sem análise |
| `403 AccessDenied` S3 | Role EC2, bucket/prefixo, região, política TLS, token temporário |
| Erro CORS no upload | Origem exata HTTPS, regra PUT e headers assinados |
| `SignatureDoesNotMatch` | Região, relógio, MIME, content-length, signedHeaders, expiração |
| Imagem não abre | Referência MySQL, chave no S3, permissão GetObject e assinatura |
| Upload falha após salvar | Obra/análise pode já existir. Edite e reenvie só mídias faltantes |
| `404` em F5 de rota | `try_files $uri $uri/ /index.html` e pasta `browser` correta |
| API aponta localhost | Recompile com environment `apiUrl: '/api'` e proxy/Nginx corretos |
| Lambda botão ausente | LAMBDA_URL/SECRET no env, reinicie a API |
| Lambda 403 ou 502 | Segredo idêntico, URL/rota, integração e logs CloudWatch |

Após compilar no Eclipse, atualize as dependências Maven (`Maven → Update Project`) se o SDK S3 não for reconhecido. Não altere a versão Spring Boot ou Angular arbitrariamente; o código depende das versões do projeto.

## 16. Entrega acadêmica e encerramento

O enunciado de referência pede aplicação na EC2, mídias no S3, CRUD no RDS privado, IAM role, VPC e Lambda. O grupo deve demonstrar o ambiente **realmente implantado**. O manual e os arquivos de configuração não substituem a implantação ou os testes.

- Grave vídeo com áudio ou legendas mostrando site HTTPS, CRUD, perfil com mídias S3, chat e a função Lambda. Mostre SG/VPC, Aurora privado, role EC2 e bucket privado sem expor segredos.
- No relatório resumido inclua link do repositório, diagrama da arquitetura efetivamente criada, link ou exportação da estimativa mensal do AWS Pricing Calculator. Registre a região e os tamanhos reais escolhidos. As escolhas e custo deste guia são sugestões, não orçamento final.
- Conforme enunciado fornecido, entrega em 11/12/2026 para `felipe.barbosa@sp.senai.br`, assunto `[UNISENAI][ADS][CONUV] Projeto 3`, corpo com nomes dos integrantes. Confirme instruções atualizadas com o professor.
- Após autorização do grupo/professor, exporte os dados necessários, faça snapshot final conforme política do grupo e encerre recursos que não precisam continuar: API Gateway, Lambda/logs, EC2/EBS/IP, Aurora/réplicas/snapshots não necessários, objetos e bucket S3, roles e VPC. Alguns itens (snapshots, IP, logs, buckets) podem continuar gerando cobranças. Não remova recursos compartilhados de outros projetos. Revise Billing/Budgets.

## 17. Referências oficiais consultadas

- VPC para Aurora: https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/USER_VPC.WorkingWithRDSInstanceinaVPC.html
- TLS Aurora MySQL: https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/ssl-certificate-rotation-aurora-mysql.html
- TLS RDS e certificados: https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/UsingWithRDS.SSL.html
- S3 URLs pré-assinadas Java: https://docs.aws.amazon.com/sdk-for-java/latest/developer-guide/examples-s3-presign.html
- Credenciais e IAM EC2: https://docs.aws.amazon.com/sdk-for-java/latest/developer-guide/ec2-iam-roles.html
- CORS S3: https://docs.aws.amazon.com/AmazonS3/latest/userguide/ManageCorsUsing.html
- Proxy Angular: https://angular.dev/tools/cli/serve
- Deploy Angular: https://angular.dev/tools/cli/deployment
- AWS CLI: https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html
- API Gateway HTTP API e Lambda: https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-develop-integrations-lambda.html
- Certbot: https://certbot.eff.org/
- Estimativa: https://calculator.aws/
