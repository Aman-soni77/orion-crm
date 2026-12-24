import React from "react";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Text } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FloatingTabBar, floatingTabBarInset } from "./FloatingTabBar";
import { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { useNavigation } from "@react-navigation/native";
import { ProductListScreen } from "../screens/ProductListScreen";
import { HomeScreen } from "../screens/HomeScreen";
import { ConstructionListScreen } from "../screens/ConstructionListScreen";
import { ProductDetailScreen } from "../screens/ProductDetailScreen";
import { EnquiryFormScreen } from "../screens/EnquiryFormScreen";
import { AccountScreen } from "../screens/AccountScreen";
import { accountScreenTitle } from "../screens/accountDashboard";
import { LoginScreen } from "../screens/LoginScreen";
import { RegisterScreen } from "../screens/RegisterScreen";
import { ForgotPasswordScreen } from "../screens/ForgotPasswordScreen";
import { WorkHubScreen } from "../screens/crm/WorkHubScreen";
import { CustomerListScreen } from "../screens/crm/CustomerListScreen";
import { CustomerDetailScreen } from "../screens/crm/CustomerDetailScreen";
import { CustomerFormScreen } from "../screens/crm/CustomerFormScreen";
import { LeadListScreen } from "../screens/crm/LeadListScreen";
import { LeadDetailScreen } from "../screens/crm/LeadDetailScreen";
import { LeadFormScreen } from "../screens/crm/LeadFormScreen";
import { TeamLeadsScreen } from "../screens/crm/TeamLeadsScreen";
import { StartVisitScreen } from "../screens/crm/StartVisitScreen";
import { VisitSessionScreen } from "../screens/crm/VisitSessionScreen";
import { VisitReportScreen } from "../screens/crm/VisitReportScreen";
import { VisitHistoryScreen } from "../screens/crm/VisitHistoryScreen";
import { FollowUpListScreen } from "../screens/crm/FollowUpListScreen";
import { PerformanceScreen } from "../screens/crm/PerformanceScreen";
import { EnquiryInboxScreen } from "../screens/crm/EnquiryInboxScreen";
import { EnquiryConvertScreen } from "../screens/crm/EnquiryConvertScreen";
import { QuotationListScreen } from "../screens/quotations/QuotationListScreen";
import { CreateQuotationScreen } from "../screens/quotations/CreateQuotationScreen";
import { QuotationDetailScreen } from "../screens/quotations/QuotationDetailScreen";
import { PendingApprovalsScreen } from "../screens/quotations/PendingApprovalsScreen";
import { OrderListScreen } from "../screens/orders/OrderListScreen";
import { OrderDetailScreen } from "../screens/orders/OrderDetailScreen";
import { PoUploadScreen } from "../screens/orders/PoUploadScreen";
import { InventoryScreen } from "../screens/orders/InventoryScreen";
import { ProductionBoardScreen } from "../screens/orders/ProductionBoardScreen";
import { DispatchFormScreen } from "../screens/orders/DispatchFormScreen";
import { InvoiceListScreen } from "../screens/orders/InvoiceListScreen";
import { InvoiceDetailScreen } from "../screens/orders/InvoiceDetailScreen";
import { RecordPaymentScreen } from "../screens/orders/RecordPaymentScreen";
import { OrderPipelineScreen } from "../screens/orders/OrderPipelineScreen";
import { DashboardScreen } from "../screens/analytics/DashboardScreen";
import { NotificationScreen } from "../screens/analytics/NotificationScreen";
import { ReportsScreen } from "../screens/analytics/ReportsScreen";
import { useAuth } from "../auth/AuthContext";
import { Button, Muted, Screen } from "../components/ui";
import { colors } from "../theme";
import {
  AccountStackParamList,
  AuthStackParamList,
  CatalogueStackParamList,
  MainTabParamList,
  RootStackParamList,
  WorkStackParamList,
} from "./types";

const RootStack = createNativeStackNavigator<RootStackParamList>();
const EnquiriesStack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();
const CatalogueStack = createNativeStackNavigator<CatalogueStackParamList>();
const AccountStack = createNativeStackNavigator<AccountStackParamList>();
const WorkStack = createNativeStackNavigator<WorkStackParamList>();
const AuthStack = createNativeStackNavigator<AuthStackParamList>();

const stackScreenOptions = {
  headerStyle: { backgroundColor: colors.paper },
  headerTintColor: colors.navy,
  headerTitleStyle: { fontWeight: "700" as const },
  contentStyle: { backgroundColor: colors.paper },
};

function CatalogueNavigator() {
  return (
    <CatalogueStack.Navigator screenOptions={stackScreenOptions}>
      <CatalogueStack.Screen name="ProductList" component={ProductListScreen} options={{ headerShown: false }} />
      <CatalogueStack.Screen
        name="ConstructionList"
        component={ConstructionListScreen}
        options={({ route }) => ({ title: route.params.categoryName, headerShown: false })}
      />
      <CatalogueStack.Screen
        name="ProductDetail"
        component={ProductDetailScreen}
        options={({ route }) => ({ title: route.params.productName ?? "Product", headerShown: false })}
      />
      <CatalogueStack.Screen name="EnquiryForm" component={EnquiryFormScreen} options={{ title: "Enquiry" }} />
    </CatalogueStack.Navigator>
  );
}

function WorkNavigator() {
  return (
    <WorkStack.Navigator screenOptions={stackScreenOptions}>
      <WorkStack.Screen name="WorkHub" component={WorkHubScreen} options={{ title: "Sales" }} />
    </WorkStack.Navigator>
  );
}

function AccountNavigator() {
  const { user } = useAuth();
  return (
    <AccountStack.Navigator screenOptions={stackScreenOptions}>
      <AccountStack.Screen name="Account" component={AccountScreen} options={{ title: accountScreenTitle(user) }} />
    </AccountStack.Navigator>
  );
}

function GuestEnquiries() {
  const navigation = useNavigation<BottomTabNavigationProp<MainTabParamList>>();
  return (
    <Screen style={{ padding: 24, gap: 12 }}>
      <Text style={{ fontSize: 28, fontWeight: "800", color: colors.ink }}>Enquiries</Text>
      <Muted>Sign in to review enquiries already on your account, or choose a construction to request a quotation.</Muted>
      <Button label="Choose a product" onPress={() => navigation.navigate("Products", { screen: "ProductList" })} />
      <Button label="Sign in" variant="secondary" onPress={() => navigation.getParent()?.navigate("Auth")} />
    </Screen>
  );
}

function EnquiriesNavigator() {
  const { user } = useAuth();
  if (!user) return <GuestEnquiries />;
  return (
    <EnquiriesStack.Navigator screenOptions={stackScreenOptions}>
      <EnquiriesStack.Screen name="EnquiryInbox" component={EnquiryInboxScreen} options={{ title: "Enquiries" }} />
    </EnquiriesStack.Navigator>
  );
}

function MainTabs() {
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const showWork = Boolean(user && user.role !== "CUSTOMER_DEALER");

  return (
    <Tab.Navigator
      tabBar={(props) => <FloatingTabBar {...props} hasUnreadEnquiries={false} />}
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
        sceneStyle: { paddingBottom: floatingTabBarInset(insets.bottom) },
        tabBarStyle: {
          position: "absolute",
          backgroundColor: "transparent",
          borderTopWidth: 0,
          elevation: 0,
        },
      }}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: "Home", sceneStyle: { paddingBottom: 0 } }} />
      <Tab.Screen
        name="Products"
        component={CatalogueNavigator}
        options={{ title: "Products", sceneStyle: { paddingBottom: 0 } }}
      />
      <Tab.Screen name="Enquiries" component={EnquiriesNavigator} options={{ title: "Enquiries" }} />
      {showWork ? <Tab.Screen name="Work" component={WorkNavigator} options={{ title: "Sales" }} /> : null}
      <Tab.Screen name="Account" component={AccountNavigator} options={{ title: "Account" }} />
    </Tab.Navigator>
  );
}

function AuthNavigator() {
  return (
    <AuthStack.Navigator screenOptions={stackScreenOptions}>
      <AuthStack.Screen name="Login" component={LoginScreen} options={{ title: "Sign in" }} />
      <AuthStack.Screen name="Register" component={RegisterScreen} options={{ title: "Register" }} />
      <AuthStack.Screen name="ForgotPassword" component={ForgotPasswordScreen} options={{ title: "Forgot password" }} />
    </AuthStack.Navigator>
  );
}

export function RootNavigator() {
  return (
    <NavigationContainer>
      <RootStack.Navigator screenOptions={stackScreenOptions}>
        <RootStack.Screen name="Main" component={MainTabs} options={{ headerShown: false }} />
        <RootStack.Screen name="Auth" component={AuthNavigator} options={{ headerShown: false, presentation: "modal" }} />
        <RootStack.Screen name="CustomerList" component={CustomerListScreen} options={{ title: "Customers" }} />
        <RootStack.Screen name="CustomerDetail" component={CustomerDetailScreen} options={{ title: "Customer" }} />
        <RootStack.Screen name="CustomerForm" component={CustomerFormScreen} options={{ title: "Customer record" }} />
        <RootStack.Screen name="LeadList" component={LeadListScreen} options={{ title: "My leads" }} />
        <RootStack.Screen name="LeadDetail" component={LeadDetailScreen} options={{ title: "Lead" }} />
        <RootStack.Screen name="LeadForm" component={LeadFormScreen} options={{ title: "New field lead" }} />
        <RootStack.Screen name="TeamLeads" component={TeamLeadsScreen} options={{ title: "Team leads" }} />
        <RootStack.Screen name="StartVisit" component={StartVisitScreen} options={{ title: "Start visit" }} />
        <RootStack.Screen name="VisitSession" component={VisitSessionScreen} options={{ title: "Visit" }} />
        <RootStack.Screen name="VisitReport" component={VisitReportScreen} options={{ title: "Meeting report" }} />
        <RootStack.Screen name="VisitHistory" component={VisitHistoryScreen} options={{ title: "Visits" }} />
        <RootStack.Screen name="FollowUpList" component={FollowUpListScreen} options={{ title: "Follow-ups" }} />
        <RootStack.Screen name="Performance" component={PerformanceScreen} options={{ title: "Performance" }} />
        <RootStack.Screen name="EnquiryInbox" component={EnquiryInboxScreen} options={{ title: "Enquiries" }} />
        <RootStack.Screen name="EnquiryConvert" component={EnquiryConvertScreen} options={{ title: "Convert enquiry" }} />
        <RootStack.Screen name="QuotationList" component={QuotationListScreen} options={{ title: "Quotations" }} />
        <RootStack.Screen name="CreateQuotation" component={CreateQuotationScreen} options={{ title: "Create quotation" }} />
        <RootStack.Screen name="QuotationDetail" component={QuotationDetailScreen} options={{ title: "Quotation" }} />
        <RootStack.Screen name="PendingApprovals" component={PendingApprovalsScreen} options={{ title: "Pending approvals" }} />
        <RootStack.Screen name="OrderList" component={OrderListScreen} options={{ title: "Orders" }} />
        <RootStack.Screen name="OrderDetail" component={OrderDetailScreen} options={{ title: "Order" }} />
        <RootStack.Screen name="PoUpload" component={PoUploadScreen} options={{ title: "Purchase order" }} />
        <RootStack.Screen name="Inventory" component={InventoryScreen} options={{ title: "Stock" }} />
        <RootStack.Screen name="ProductionBoard" component={ProductionBoardScreen} options={{ title: "Production" }} />
        <RootStack.Screen name="DispatchForm" component={DispatchFormScreen} options={{ title: "Dispatch" }} />
        <RootStack.Screen name="InvoiceList" component={InvoiceListScreen} options={{ title: "Invoices" }} />
        <RootStack.Screen name="InvoiceDetail" component={InvoiceDetailScreen} options={{ title: "Invoice" }} />
        <RootStack.Screen name="RecordPayment" component={RecordPaymentScreen} options={{ title: "Record payment" }} />
        <RootStack.Screen name="OrderPipeline" component={OrderPipelineScreen} options={{ title: "Order pipeline" }} />
        <RootStack.Screen name="Dashboard" component={DashboardScreen} options={{ title: "Dashboard" }} />
        <RootStack.Screen name="Notifications" component={NotificationScreen} options={{ title: "Notifications" }} />
        <RootStack.Screen name="Reports" component={ReportsScreen} options={{ title: "Reports" }} />
      </RootStack.Navigator>
    </NavigationContainer>
  );
}
