use reqwest::Client;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::time::Duration;

pub const DEFAULT_OPENVSX_URL: &str = "https://open-vsx.org";

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenVsxExtensionItem {
    pub id: String,
    pub namespace: String,
    pub name: String,
    pub display_name: String,
    pub version: String,
    pub description: String,
    pub download_count: u64,
    pub average_rating: Option<f64>,
    pub icon_url: Option<String>,
    pub download_url: Option<String>,
    pub readme_url: Option<String>,
    pub homepage: Option<String>,
    pub categories: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenVsxSearchResponse {
    pub total_size: usize,
    pub offset: usize,
    pub extensions: Vec<OpenVsxExtensionItem>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenVsxDetailResponse {
    pub item: OpenVsxExtensionItem,
    pub readme_markdown: Option<String>,
    pub license: Option<String>,
    pub repository: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct RawSearchResponse {
    #[serde(default)]
    total_size: usize,
    #[serde(default)]
    offset: usize,
    #[serde(default)]
    extensions: Vec<RawExtensionSummary>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct RawExtensionSummary {
    #[serde(default)]
    namespace: String,
    #[serde(default)]
    name: String,
    display_name: Option<String>,
    #[serde(default)]
    version: String,
    description: Option<String>,
    #[serde(default)]
    download_count: u64,
    average_rating: Option<f64>,
    #[serde(default)]
    files: RawExtensionFiles,
    #[serde(default)]
    categories: Vec<String>,
    homepage: Option<String>,
    license: Option<String>,
    repository: Option<String>,
}

#[derive(Debug, Default, Deserialize)]
struct RawExtensionFiles {
    download: Option<String>,
    icon: Option<String>,
    readme: Option<String>,
}

fn build_http_client(proxy_url: Option<&str>) -> Result<Client, String> {
    let mut builder = Client::builder()
        .timeout(Duration::from_secs(30))
        .user_agent(concat!("MDReader/", env!("CARGO_PKG_VERSION")));

    if let Some(proxy) = proxy_url.map(str::trim).filter(|s| !s.is_empty()) {
        let p = reqwest::Proxy::all(proxy).map_err(|e| format!("代理地址无效: {}", e))?;
        builder = builder.proxy(p);
    }

    builder
        .build()
        .map_err(|e| format!("初始化 HTTP 客户端失败: {}", e))
}

fn normalize_registry_url(registry_url: Option<&str>) -> String {
    let base = registry_url
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or(DEFAULT_OPENVSX_URL);
    base.trim_end_matches('/').to_string()
}

fn to_extension_item(raw: RawExtensionSummary) -> OpenVsxExtensionItem {
    let id = format!("{}.{}", raw.namespace, raw.name);
    OpenVsxExtensionItem {
        id,
        display_name: raw
            .display_name
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| raw.name.clone()),
        namespace: raw.namespace,
        name: raw.name,
        version: raw.version,
        description: raw.description.unwrap_or_default(),
        download_count: raw.download_count,
        average_rating: raw.average_rating,
        icon_url: raw.files.icon,
        download_url: raw.files.download,
        readme_url: raw.files.readme,
        homepage: raw.homepage,
        categories: raw.categories,
    }
}

pub async fn search_openvsx(
    query: String,
    category: Option<String>,
    offset: Option<usize>,
    size: Option<usize>,
    registry_url: Option<String>,
    proxy_url: Option<String>,
) -> Result<OpenVsxSearchResponse, String> {
    let client = build_http_client(proxy_url.as_deref())?;
    let base = normalize_registry_url(registry_url.as_deref());
    let mut url = format!("{}/api/-/search", base);

    let mut params: Vec<(&str, String)> = Vec::new();
    let trimmed_query = query.trim();
    if !trimmed_query.is_empty() {
        params.push(("query", trimmed_query.to_string()));
    }
    if let Some(cat) = category.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        params.push(("category", cat.to_string()));
    }
    params.push(("size", size.unwrap_or(20).clamp(1, 50).to_string()));
    params.push(("offset", offset.unwrap_or(0).to_string()));
    params.push(("sortBy", "downloadCount".to_string()));
    params.push(("sortOrder", "desc".to_string()));

    let resp = client
        .get(&url)
        .query(&params)
        .send()
        .await
        .map_err(|e| {
            format!(
                "连接插件市场失败（可检查网络或在设置中配置代理/镜像源）: {}",
                e
            )
        })?;

    if !resp.status().is_success() {
        url.truncate(80);
        return Err(format!("插件市场返回状态码 {} ({})", resp.status(), url));
    }

    let raw: RawSearchResponse = resp
        .json()
        .await
        .map_err(|e| format!("解析插件市场响应失败: {}", e))?;

    Ok(OpenVsxSearchResponse {
        total_size: raw.total_size,
        offset: raw.offset,
        extensions: raw.extensions.into_iter().map(to_extension_item).collect(),
    })
}

pub async fn get_openvsx_detail(
    namespace: String,
    name: String,
    registry_url: Option<String>,
    proxy_url: Option<String>,
) -> Result<OpenVsxDetailResponse, String> {
    let client = build_http_client(proxy_url.as_deref())?;
    let base = normalize_registry_url(registry_url.as_deref());
    let url = format!(
        "{}/api/{}/{}",
        base,
        urlencoding::encode(namespace.trim()),
        urlencoding::encode(name.trim())
    );

    let resp = client
        .get(&url)
        .send()
        .await
        .map_err(|e| format!("获取插件详情失败: {}", e))?;

    if !resp.status().is_success() {
        return Err(format!("获取插件详情失败，状态码: {}", resp.status()));
    }

    let raw: RawExtensionSummary = resp
        .json()
        .await
        .map_err(|e| format!("解析插件详情失败: {}", e))?;

    let license = raw.license.clone();
    let repository = raw.repository.clone();
    let readme_url = raw.files.readme.clone();
    let item = to_extension_item(raw);

    let readme_markdown = if let Some(r_url) = readme_url {
        match client.get(&r_url).send().await {
            Ok(r) if r.status().is_success() => r.text().await.ok(),
            _ => None,
        }
    } else {
        None
    };

    Ok(OpenVsxDetailResponse {
        item,
        readme_markdown,
        license,
        repository,
    })
}

pub async fn download_package_bytes(
    download_url: &str,
    expected_sha256: Option<&str>,
    proxy_url: Option<&str>,
) -> Result<Vec<u8>, String> {
    let client = build_http_client(proxy_url)?;
    let resp = client
        .get(download_url)
        .send()
        .await
        .map_err(|e| format!("下载插件包失败: {}", e))?;

    if !resp.status().is_success() {
        return Err(format!("下载插件包失败，状态码: {}", resp.status()));
    }

    let bytes = resp
        .bytes()
        .await
        .map_err(|e| format!("读取插件包数据失败: {}", e))?
        .to_vec();

    if bytes.is_empty() {
        return Err("下载的插件包为空".to_string());
    }

    if let Some(expected) = expected_sha256.map(str::trim).filter(|s| !s.is_empty()) {
        let mut hasher = Sha256::new();
        hasher.update(&bytes);
        let actual: String = hasher
            .finalize()
            .iter()
            .map(|b| format!("{:02x}", b))
            .collect();
        if !actual.eq_ignore_ascii_case(expected) {
            return Err(format!(
                "插件包 SHA-256 校验失败（期望 {}，实际 {}）",
                expected, actual
            ));
        }
    }

    Ok(bytes)
}
